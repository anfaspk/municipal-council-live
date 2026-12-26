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
  output,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../core/clock/server-clock.service';
import { Fullscreen } from '../../core/screen/fullscreen';
import { ScreenState } from '../../core/screen/screen.state';
import { WinnersStore } from '../../data/winners.store';
import { DrawFocus } from '../../core/screen/draw-focus';
import { WinnersTies } from './winners-ties';
import { GEO } from '../../domain/geo/geo.data';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { watchStageSwipe } from '../../shared/motion/stage-swipe';
import { SlideClock } from '../../shared/motion/slide-clock';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { trapTab } from '../../shared/ui/focus-trap';
import { IconComponent } from '../../shared/ui/icon.component';
import { Photos } from '../../core/photo/photos.service';
import { warmWinners } from './winners-warm';
import { WinnersMemo } from './winners-memo';
import { WinnersPickerComponent } from './winners-picker.component';
import { WinnersRegionComponent } from './winners-region.component';
import { wt } from './winners-strings';
import { stepIndex, WIL_STEP, winnersKey } from './winners.model';
import { WinnersView } from './winners.view';
import { WnTPipe } from './wn-t.pipe';
import { listSep } from '../../domain/locale';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { LatticeComponent } from '../../shared/ui/lattice.component';

@Component({
  selector: 'div.wn-root',
  imports: [
    IconComponent,
    WinnersPickerComponent,
    WinnersRegionComponent,
    LatticeComponent,
    WnTPipe,
    LangSwitchComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'winners' }, WinnersView],
  host: {
    tabindex: '-1',
    '[attr.data-theme]': 'theme()',
    '[class.on]': 'isOpen()',
    '[class.wn-held]': 'held()',
    '[class.wn-in-reg]': '!!gov()',
    '(document:keydown)': 'onKey($event)',
  },
  templateUrl: './winners.component.html',
  styleUrls: ['./winners.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnersComponent {
  protected readonly screen = inject(ScreenState);
  protected readonly full = inject(Fullscreen);
  protected readonly store = inject(WinnersStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly walk = new SlideClock();
  private readonly memo = inject(WinnersMemo);
  protected readonly counting = inject(ServerClock).counting;

  readonly theme = input<'night' | 'daylight'>('night');
  readonly themeToggle = output<void>();
  protected readonly logos = computed(() =>
    this.theme() === 'night' ? { moi: MOI_LOGO_DARK, el: LOGO_DARK } : { moi: MOI_LOGO, el: LOGO },
  );
  protected readonly step = WIL_STEP;

  protected readonly isOpen = signal(false);
  protected readonly gov = signal<string | null>(null);
  protected readonly cur = signal(0);
  protected readonly lap = signal(0);
  protected readonly paused = signal(false);
  protected readonly hover = signal(false);
  protected readonly held = computed(() => this.paused() || this.hover());
  protected readonly say = signal('');

  protected readonly view = inject(WinnersView);
  protected readonly cards = this.view.cards;
  protected readonly card = computed(() => this.cards().find((c) => c.id === this.gov()) ?? null);
  protected readonly wils = this.view.wils;
  protected readonly walking = computed(() => this.wils().length > 1);
  protected readonly stamp = this.view.stamp;
  protected readonly ties = new WinnersTies(this.isOpen);

  private opened = false;
  private pendWil: number | null = null;
  private stepSet = false;

  constructor() {
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () =>
        this.host.querySelector<HTMLElement>('.wn-rail') ?? this.host.querySelector('.wn-pick'),
    });
    watchStageSwipe(this.host, (s) => this.gov() && this.move(s));
    effect(() => {
      const on = this.screen.is('winners');
      untracked(() => (on ? this.open() : this.shut()));
    });
    effect(() => {
      const c = this.isOpen() ? this.card() : null;
      untracked(() => this.store.watch(c ? c.apiId : null, this));
      if (this.isOpen()) untracked(() => this.screen.winnersAddress(c?.id ?? null));
    });
    effect(() => {
      const ws = this.wils(),
        n = ws.length;
      untracked(() => {
        if (this.pendWil !== null && n) {
          const i = ws.findIndex((w) => w.id === this.pendWil);
          this.pendWil = null;
          if (i >= 0) this.cur.set(i);
        }
        if (this.cur() >= n) this.cur.set(0);
        if (n && !this.stepSet) this.schedule();
      });
    });
    const photos = inject(Photos);
    effect(() => {
      const ws = this.wils(),
        i = this.cur();
      untracked(() => warmWinners(photos, [ws[i], ws[(i + 1) % ws.length]]));
    });
    this.memo.follow(
      this.isOpen,
      this.gov,
      () => this.wils()[this.cur()]?.id ?? this.pendWil,
      this.paused,
    );
    effect(() => {
      const h = this.held();
      untracked(() => (h || !this.gov() ? this.walk.stop() : this.walk.start()));
    });
    inject(DestroyRef).onDestroy(() => {
      this.walk.reset();
      this.store.watch(null, this);
    });
  }

  private open(): void {
    this.isOpen.set(true);
    const handoff = this.screen.takeHandoff(),
      link = this.opened && !handoff ? null : this.screen.takeBootWil(),
      boot = handoff ?? link?.gov ?? (this.opened ? null : this.screen.bootRegion);
    const kept = handoff || link ? null : this.memo.kept(),
      g = kept ? kept.gov : boot;
    this.opened = true;
    this.gov.set(g && Object.hasOwn(GEO.g, g) ? g : null);
    this.cur.set(0);
    this.pendWil = kept ? kept.wil : (link?.wil ?? null);
    this.paused.set(kept ? kept.paused : !!link);
    afterNextRender(() => this.focusFirst(), { injector: this.injector });
  }
  private shut(): void {
    if (this.isOpen()) this.memo.clear();
    this.isOpen.set(false);
    this.gov.set(null);
    this.walk.reset();
    this.stepSet = false;
  }

  protected close(): void {
    this.screen.leave('winners');
  }

  protected toCount(): void {
    const g = this.gov();
    if (g) this.screen.openOn('wall', g, null);
    else this.screen.show('wall');
  }

  private readonly drawFocus = inject(DrawFocus);
  protected openDraw(id: number): void {
    const g = this.gov();
    if (!g || !this.ties.wils().has(id)) return;
    this.drawFocus.openFromWinners(g, id, !!this.ties.wils().get(id));
    this.screen.show('draw');
  }

  protected pick(id: string, focus = true): void {
    if (id === this.gov() || !Object.hasOwn(GEO.g, id)) return;
    this.memo.q = '';
    this.gov.set(id);
    this.cur.set(0);
    this.paused.set(false);
    this.hover.set(false);
    this.schedule();
    this.say.set(this.card()?.name ?? '');
    if (focus) afterNextRender(() => this.focusFirst(), { injector: this.injector });
  }

  protected back(): void {
    const was = this.gov();
    this.gov.set(null);
    this.walk.reset();
    this.stepSet = false;
    afterNextRender(
      () =>
        (
          this.host.querySelector<HTMLElement>('.wn-gov[data-g="' + was + '"]') ??
          this.host.querySelector<HTMLElement>('.wn-gov')
        )?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }

  protected choose(i: number): void {
    this.cur.set(stepIndex(i, this.wils().length, 0));
    this.schedule();
    this.announce();
  }
  protected move(step: number): void {
    this.choose(this.cur() + step);
  }
  protected togglePlay(): void {
    this.paused.update((p) => !p);
    this.say.set(wt(this.paused() ? 'wnPause' : 'wnPlay'));
  }

  private schedule(): void {
    this.walk.reset();
    this.lap.update((n) => n + 1);
    this.stepSet = !!this.gov() && this.walking();
    if (!this.stepSet) return;
    this.walk.at(WIL_STEP, () => {
      this.cur.set(stepIndex(this.cur(), this.wils().length, 1));
      this.schedule();
    });
    if (!this.held()) this.walk.start();
  }

  private announce(): void {
    const w = this.wils()[this.cur()];
    if (!w) return;
    this.say.set(
      w.name +
        ': ' +
        (w.published ? w.winners.map((c) => c.name).join(listSep()) : wt('wnPending')),
    );
  }

  private focusFirst(): void {
    if (!this.isOpen()) return;
    ((this.gov() ? this.host.querySelector<HTMLElement>('.wn-wil.on') : null) ?? this.host).focus({
      preventScroll: true,
    });
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('winners') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = target?.closest<HTMLInputElement | HTMLSelectElement>('input, select');
    const a = winnersKey(
      {
        key: e.key,
        keyCode: e.keyCode,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        onButton: !!target?.closest('button'),
        onField: !!field,
      },
      !!this.gov(),
    );
    if (!a) return;
    if (a.type === 'tab') return trapTab(this.host, e, 'button, select, input');
    e.preventDefault();
    if (a.type === 'fullscreen') return this.full.toggle();
    if (a.type === 'back' && field instanceof HTMLInputElement && field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (a.type === 'back') return this.gov() ? this.back() : this.close();
    if (a.type === 'play') return this.togglePlay();
    if (a.type === 'move') return this.move(a.step);
    this.choose(a.to === 'first' ? 0 : this.wils().length - 1);
  }
}
