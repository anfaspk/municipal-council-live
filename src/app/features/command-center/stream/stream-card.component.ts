import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import { Fullscreen } from '../../../core/screen/fullscreen';
import { ScreenState } from '../../../core/screen/screen.state';
import { lang } from '../../../domain/locale';
import { posterOf, previewOf } from '../../../domain/stream';
import { ornaments } from '../../../shared/motion/effects-tier';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { StreamPlayer } from './stream-player';

const isVisible = (): boolean => document.visibilityState !== 'hidden';

@Component({
  selector: 'div[lsCard]',
  imports: [IconComponent, TPipe],
  host: { class: 'ls-in', '(document:visibilitychange)': 'seen()' },
  styleUrls: ['./stream-card.scss'],
  template: `@let p = player();
    <div class="ls-view mj-z" [class.ls-on]="p?.playing()">
      <video #video class="ls-video" aria-hidden="true" tabindex="-1" [poster]="poster()"></video>
      <button #view type="button" class="ls-open" (click)="open(false)">
        <span class="ls-cta"
          ><span class="ls-play"><svg [mjIcon]="'play'"></svg></span
          ><b>{{ 'streamWatch' | t }}</b></span
        >
      </button>
      <button
        type="button"
        class="ls-fs"
        [title]="'streamFull' | t"
        [attr.aria-label]="'streamFull' | t"
        (click)="open(true)"
      >
        <svg [mjIcon]="'expand'"></svg>
      </button>
      @if (p?.status() === 'error') {
        <span class="ls-note">{{ 'streamErr' | t }}</span>
      }
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreamCardComponent {
  readonly covered = input(false);
  private readonly state = inject(CommandCenterState);
  private readonly screen = inject(ScreenState);
  private readonly full = inject(Fullscreen);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly view = viewChild.required<ElementRef<HTMLButtonElement>>('view');
  protected readonly preview = computed(() => previewOf(lang()));
  protected readonly poster = computed(() => posterOf(this.preview(), 540));
  protected readonly player = signal<StreamPlayer | null>(null);
  private readonly visible = signal(isVisible());
  private readonly rendered = signal(false);
  private readonly shown = computed(
    () =>
      this.rendered() &&
      ornaments() &&
      this.visible() &&
      this.screen.is('dashboard') &&
      !this.covered() &&
      this.state.streamOpen() === null,
  );
  private readonly armed = signal(false);

  constructor() {
    afterNextRender(() => this.rendered.set(true));
    effect((onCleanup) => {
      const url = this.preview().url;
      if (!this.armed()) return;
      const p = untracked(
        () =>
          new StreamPlayer(this.video().nativeElement, url, {
            muted: true,
            autoplay: this.shown(),
          }),
      );
      this.player.set(p);
      onCleanup(() => {
        p.destroy();
        this.player.set(null);
      });
    });
    effect(() => {
      const show = this.shown();
      if (show) this.armed.set(true);
      const p = untracked(this.player);
      if (show) p?.play();
      else p?.pause();
    });
    const injector = inject(Injector);
    let wasOpen = false;
    effect(() => {
      const isOpen = this.state.streamOpen() !== null;
      if (wasOpen && !isOpen)
        afterNextRender(() => this.view().nativeElement.focus({ preventScroll: true }), {
          injector,
        });
      wasOpen = isOpen;
    });
  }

  protected seen(): void {
    this.visible.set(isVisible());
  }

  protected open(cinema: boolean): void {
    if (cinema) {
      const kept = this.full.on();
      this.state.streamCinema.set(kept ? 'kept' : 'own');
      if (!kept) this.full.toggle();
    }
    const p = this.player();
    this.state.streamOpen.set({
      url: this.preview().url,
      at: p && !p.live() ? p.currentTime : 0,
    });
  }
}
