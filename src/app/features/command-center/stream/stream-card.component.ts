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
  untracked,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { Fullscreen } from '../../../core/screen/fullscreen';
import { ScreenState } from '../../../core/screen/screen.state';
import { lang } from '../../../domain/locale';
import { parseBroadcasts, pickBroadcast, posterOf, sameBroadcast } from '../../../domain/stream';
import { ornaments } from '../../../shared/motion/effects-tier';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { StreamOffComponent } from './stream-off.component';
import { StreamPlayer } from './stream-player';

@Component({
  selector: 'div[lsCard]',
  imports: [IconComponent, StreamOffComponent, TPipe],
  host: { class: 'ls-in' },
  styleUrls: ['./stream-card.scss'],
  template: `@let p = player();
    <div class="ls-view mj-z" [class.ls-on]="p?.playing()" [class.ls-none]="!cast()">
      <video #video class="ls-video" aria-hidden="true" tabindex="-1" [poster]="poster()"></video>
      @if (cast()) {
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
      } @else {
        <div lsOff></div>
      }
      @if (cast() && p?.status() === 'error') {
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
  private readonly view = viewChild<ElementRef<HTMLButtonElement>>('view');
  private readonly aSL = inject(ServerClock).broadcastList;
  private readonly casts = computed(() => parseBroadcasts(this.aSL()));
  protected readonly cast = computed(() => pickBroadcast(this.casts(), lang()), {
    equal: sameBroadcast,
  });
  protected readonly poster = computed(() => posterOf(this.cast(), 540));
  protected readonly player = signal<StreamPlayer | null>(null);
  private readonly visible = signal(document.visibilityState !== 'hidden');
  private readonly rendered = signal(false);
  private readonly shown = computed(
    () =>
      this.rendered() &&
      ornaments() &&
      this.visible() &&
      this.screen.is('dashboard') &&
      !this.covered() &&
      this.state.streamAt() === null,
  );

  constructor() {
    const seen = () => this.visible.set(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', seen);
    afterNextRender(() => this.rendered.set(true));
    effect(() => {
      const show = this.shown(),
        cast = this.cast();
      untracked(() => {
        let p = this.player();
        if (p && p.src !== cast?.url) {
          p.destroy();
          this.player.set((p = null));
        }
        if (show && cast && !p) {
          p = new StreamPlayer(this.video().nativeElement, cast.url, {
            muted: true,
            autoplay: true,
          });
          this.player.set(p);
        } else if (show) p?.play();
        else p?.pause();
      });
    });
    const injector = inject(Injector);
    let open = false;
    effect(() => {
      const now = this.state.streamAt() !== null;
      if (open && !now)
        afterNextRender(() => this.view()?.nativeElement.focus({ preventScroll: true }), {
          injector,
        });
      open = now;
    });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', seen);
      this.player()?.destroy();
    });
  }

  protected open(cinema: boolean): void {
    if (cinema) {
      const kept = this.full.on();
      this.state.streamCinema.set(kept ? 'kept' : 'own');
      if (!kept) this.full.toggle();
    }
    const p = this.player();
    this.state.streamAt.set(p && !p.live() ? p.currentTime : 0);
  }
}
