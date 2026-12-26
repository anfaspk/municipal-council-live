import {
  booleanAttribute,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  InjectionToken,
  input,
  untracked,
} from '@angular/core';
import { LangState } from '../../core/i18n/lang.state';
import { litTicks } from '../ui/phone/turnout.model';
import { easeExpo } from './easing';
import { FRAME_SCOPE, FrameHandle, FrameLoop } from './frame-loop.service';
import { hasNumber, textMixer } from './live-text.model';
import { reducedMotion } from './reduced-motion';
import { tween } from './tween';

export const LIVE_MS = 1600;
export const LIVE_FIGURES = new InjectionToken<boolean>('figures count on', {
  providedIn: 'root',
  factory: () => true,
});

class Live {
  readonly el: Element = inject(ElementRef).nativeElement;
  readonly frames = inject(FrameLoop);
  readonly scope = inject(FRAME_SCOPE);
  private readonly lang = inject(LangState);
  private readonly on = inject(LIVE_FIGURES);
  private job: FrameHandle | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }
  stop(): void {
    this.job?.stop();
    this.job = null;
  }
  still(): boolean {
    return (
      !this.on || reducedMotion() || this.frames.isPaused(this.scope) || !!this.el.closest('.still')
    );
  }
  intro(asked: boolean): boolean {
    return asked && !this.lang.switched() && !this.still();
  }
  run(ms: number, draw: (k: number) => void): void {
    this.stop();
    if (this.still()) draw(1);
    else {
      draw(0);
      this.job = tween(this.frames, ms, draw, null, easeExpo, this.scope);
    }
  }
  soon(write: () => void): void {
    this.stop();
    this.job = this.frames.once(
      { write: () => (this.job = this.frames.once({ write }, this.scope)) },
      this.scope,
    );
  }
}

@Directive({ selector: '[mjLive]' })
export class LiveTextDirective {
  readonly text = input.required<string>({ alias: 'mjLive' });
  readonly liveIntro = input(false, { transform: booleanAttribute });
  readonly liveMs = input(LIVE_MS);
  private readonly live = new Live();
  private shown: string | null = null;

  constructor() {
    effect(() => {
      const to = this.text();
      untracked(() => this.go(to));
    });
  }

  private go(to: string): void {
    const from = this.shown,
      first = from === null || !hasNumber(from),
      mix = first && !this.live.intro(this.liveIntro()) ? null : textMixer(first ? null : from, to);
    if (mix) this.live.run(this.liveMs(), (k) => this.set(mix(k)));
    else {
      this.live.stop();
      this.set(to);
    }
  }
  private set(s: string): void {
    if (s === this.shown) return;
    this.shown = s;
    this.live.el.textContent = s;
  }
}

@Directive({ selector: '[mjLiveK]' })
export class LiveKDirective {
  readonly k = input.required<number>({ alias: 'mjLiveK' });
  readonly liveIntro = input(false, { transform: booleanAttribute });

  constructor() {
    const live = new Live(),
      set = (k: number) => (live.el as HTMLElement).style.setProperty('--k', String(k));
    grow(live, this.k, this.liveIntro, set);
  }
}

@Directive({ selector: 'circle[mjLiveArc]' })
export class LiveArcDirective {
  readonly k = input.required<number>({ alias: 'mjLiveArc' });
  readonly liveIntro = input(false, { transform: booleanAttribute });

  constructor() {
    const live = new Live(),
      set = (k: number) => live.el.setAttribute('stroke-dasharray', k * 100 + ' 100');
    grow(live, this.k, this.liveIntro, set);
  }
}

function grow(live: Live, k: () => number, intro: () => boolean, set: (k: number) => void): void {
  let first = true;
  effect(() => {
    const to = k();
    untracked(() => {
      live.stop();
      if (first && live.intro(intro())) {
        set(0);
        live.soon(() => set(to));
      } else set(to);
      first = false;
    });
  });
}

@Directive({ selector: 'svg[mjLiveMarks]' })
export class LiveMarksDirective {
  readonly k = input.required<number>({ alias: 'mjLiveMarks' });
  readonly marksDraw = input.required<(k: number) => { on: string; off: string }>();
  readonly marksOf = input.required<number>();
  readonly liveIntro = input(false, { transform: booleanAttribute });
  private readonly live = new Live();
  private at: number | null = null;
  private lit = -1;

  constructor() {
    effect(() => {
      const to = this.k();
      untracked(() => {
        const from = this.at ?? (this.live.intro(this.liveIntro()) ? 0 : to);
        if (from === to) {
          this.live.stop();
          this.set(to);
        } else this.live.run(LIVE_MS, (t) => this.set(from + (to - from) * t));
      });
    });
  }

  private set(k: number): void {
    this.at = k;
    const lit = litTicks(k, this.marksOf());
    if (lit === this.lit) return;
    this.lit = lit;
    const d = this.marksDraw()(k);
    this.live.el.querySelector('.on')?.setAttribute('d', d.on);
    this.live.el.querySelector('.off')?.setAttribute('d', d.off);
  }
}
