import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { Fullscreen } from '../../../core/screen/fullscreen';
import { ScreenState } from '../../../core/screen/screen.state';
import { lang, type Lang } from '../../../domain/locale';
import { playShare, playTime, streamPoster, streamUrl } from '../../../domain/stream';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { keyOf } from '../../../shared/motion/screen-keys';
import { AmbientComponent } from '../../../shared/ui/ambient.component';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../../shared/ui/brand';
import { trapTab } from '../../../shared/ui/focus-trap';
import { HorizonComponent } from '../../../shared/ui/horizon.component';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { StreamPlayer } from './stream-player';

const IDLE_MS = 4000;
const LEAVE_MS = 320;
const STEP_S = 10;

@Component({
  selector: 'div[lsFull]',
  imports: [AmbientComponent, HorizonComponent, IconComponent, TPipe],
  host: {
    class: 'ls-full',
    '[class.ls-out]': 'leaving()',
    '[class.ls-idle]': 'idle()',
    '[class.ls-cinema]': 'cinema()',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '(pointermove)': 'wake()',
    '(pointerdown)': 'down($event)',
  },
  styleUrls: ['./stream-full.scss', './stream-cinema.scss'],
  templateUrl: './stream-full.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreamFullComponent {
  readonly from = input(0);
  protected readonly label = t('streamTitle');
  protected readonly state = inject(CommandCenterState);
  protected readonly full = inject(Fullscreen);
  private readonly screen = inject(ScreenState);
  protected readonly night = computed(() => this.state.theme() === 'night');
  protected readonly moi = MOI_LOGO;
  protected readonly moiDark = MOI_LOGO_DARK;
  protected readonly election = LOGO;
  protected readonly electionDark = LOGO_DARK;
  protected readonly bLang = signal<Lang>(lang());
  protected readonly langs: readonly Lang[] = ['ar', 'en'];
  protected readonly names: Readonly<Record<Lang, string>> = {
    ar: t('streamInAr'),
    en: t('streamInEn'),
  };
  protected readonly poster = computed(() => streamPoster(this.bLang(), 1080));
  protected readonly cinema = signal(false);
  private owned = false;
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  protected readonly player = signal<StreamPlayer | null>(null);
  protected readonly leaving = signal(false);
  protected readonly idle = signal(false);
  protected readonly menu = signal(false);
  protected readonly quality = computed(() => {
    const p = this.player();
    if (!p) return '';
    if (p.pick()) return t('streamRes', { h: p.pick() });
    return p.shown() ? t('streamAutoAt', { q: t('streamRes', { h: p.shown() }) }) : t('streamAuto');
  });
  protected readonly clock = computed(() => playTime(this.player()?.time() ?? 0));
  protected readonly length = computed(() => playTime(this.player()?.duration() ?? NaN));
  protected readonly at = computed(() => {
    const p = this.player();
    return p ? Math.round(playShare(p.time(), p.duration()) * 1000) : 0;
  });
  protected readonly vol = computed(() => {
    const p = this.player();
    return p && !p.muted() ? Math.round(p.volume() * 100) : 0;
  });
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private idleTimer?: ReturnType<typeof setTimeout>;
  private out?: ReturnType<typeof setTimeout>;

  constructor() {
    const keys = (e: KeyboardEvent) => this.key(e);
    document.addEventListener('keydown', keys, true);
    const asked = this.state.streamCinema();
    this.cinema.set(asked !== 'off');
    this.owned = asked === 'own';
    this.state.streamCinema.set('off');
    let was = this.full.on();
    effect(() => {
      const on = this.full.on();
      if (was && !on) {
        this.cinema.set(false);
        this.owned = false;
      }
      was = on;
    });
    afterNextRender(() => {
      this.player.set(
        new StreamPlayer(this.video().nativeElement, streamUrl(this.bLang()), {
          muted: false,
          autoplay: true,
          from: this.from(),
        }),
      );
      this.host.querySelector<HTMLElement>('.ls-toggle')?.focus({ preventScroll: true });
      this.wake();
    });
    effect(() => {
      if (!this.screen.is('dashboard')) this.done();
    });
    effect(() => {
      if (!this.player()?.playing()) this.wake();
    });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', keys, true);
      clearTimeout(this.idleTimer);
      clearTimeout(this.out);
      this.player()?.destroy();
    });
  }

  wake(): void {
    this.idle.set(false);
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.player()?.playing() && !this.menu()) this.idle.set(true);
    }, IDLE_MS);
  }
  protected down(e: PointerEvent): void {
    this.wake();
    if (this.menu() && !(e.target as Element | null)?.closest('.ls-q')) this.menu.set(false);
  }

  protected openMenu(): void {
    this.menu.update((m) => !m);
    if (this.menu())
      afterNextRender(
        () => this.host.querySelector<HTMLElement>('.ls-menu [aria-checked="true"]')?.focus(),
        { injector: this.injector },
      );
  }
  protected choose(height: number): void {
    this.player()?.setQuality(height);
    this.closeMenu();
  }
  private closeMenu(): void {
    this.menu.set(false);
    this.host.querySelector<HTMLElement>('.ls-qbtn')?.focus({ preventScroll: true });
  }
  private walk(e: KeyboardEvent, k: string): boolean {
    const items = [...this.host.querySelectorAll<HTMLElement>('.ls-menu button')];
    if (!items.length || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(k)) return false;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement),
      n = items.length,
      to = k === 'Home' ? 0 : k === 'End' ? n - 1 : (i + (k === 'ArrowDown' ? 1 : -1) + n) % n;
    items[to]?.focus();
    return true;
  }

  protected setLang(l: Lang): void {
    const old = this.player();
    if (!old || l === this.bLang()) return;
    const from = old.live() ? 0 : old.currentTime,
      volume = old.volume(),
      go = old.playing() || old.status() !== 'ready';
    const opts = {
      muted: old.muted(),
      autoplay: go,
      quality: old.pick(),
      ...(from ? { from } : {}),
    };
    old.destroy();
    this.menu.set(false);
    this.bLang.set(l);
    const video = this.video().nativeElement;
    video.volume = volume;
    this.player.set(new StreamPlayer(video, streamUrl(l), opts));
    this.wake();
  }

  protected screenFull(): void {
    if (this.cinema()) {
      this.cinema.set(false);
      if (this.owned && this.full.on()) this.full.toggle();
      this.owned = false;
    } else {
      this.cinema.set(true);
      if (!this.full.on()) {
        this.owned = true;
        this.full.toggle();
      }
    }
    this.wake();
  }

  protected toggle(): void {
    this.player()?.toggle();
  }
  protected mute(): void {
    const p = this.player();
    p?.setMuted(!p.muted());
  }
  protected seek(e: Event): void {
    this.player()?.seek(Number((e.target as HTMLInputElement).value) / 1000);
  }
  protected setVol(e: Event): void {
    this.player()?.setVolume(Number((e.target as HTMLInputElement).value) / 100);
  }

  private key(e: KeyboardEvent): void {
    if (e.defaultPrevented || this.leaving()) return;
    this.wake();
    const k = keyOf(e),
      p = this.player(),
      tag = (e.target as HTMLElement | null)?.tagName;
    if (k === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return this.menu() ? this.closeMenu() : this.leave();
    }
    if (this.menu() && this.walk(e, k)) return;
    if (k === 'Tab') return trapTab(this.host, e, 'button, input');
    if (k === 'MediaPlayPause') return this.toggle();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (tag === 'INPUT' || (tag === 'BUTTON' && (k === ' ' || k === 'Enter'))) return;
    const step = (dir: number) => {
      if (!p || p.live()) return;
      e.preventDefault();
      p.seek((p.currentTime + dir * STEP_S) / p.duration());
    };
    const rtl = document.documentElement.dir === 'rtl';
    if (k === ' ' || k === 'k' || k === 'K') {
      e.preventDefault();
      this.toggle();
    } else if (k === 'm' || k === 'M') this.mute();
    else if (k === 'f' || k === 'F') this.screenFull();
    else if (k === 'ArrowRight') step(rtl ? -1 : 1);
    else if (k === 'ArrowLeft') step(rtl ? 1 : -1);
  }

  protected leave(): void {
    if (this.leaving()) return;
    if (this.owned && this.full.on()) this.full.toggle();
    this.owned = false;
    if (reducedMotion()) return this.done();
    this.leaving.set(true);
    this.out = setTimeout(() => this.done(), LEAVE_MS);
  }
  private done(): void {
    if (this.state.streamAt() === null) return;
    this.state.streamAt.set(null);
  }
}
