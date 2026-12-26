import { DestroyRef, Directive, effect, ElementRef, inject, input, untracked } from '@angular/core';
import { CountUpGroup } from '../../../shared/motion/count-up.directive';
import { FRAME_SCOPE, FrameHandle, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { mixPath } from '../../../shared/motion/mix-path';
import { tween } from '../../../shared/motion/tween';
import { TV_LIVE_MS, tvLiveEase } from './tv-live';

@Directive({ selector: '[tvEase]' })
export class TvEaseDirective {
  readonly attrs = input.required<Readonly<Record<string, string>>>({ alias: 'tvEase' });
  private readonly el: Element = inject(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly scope = inject(FRAME_SCOPE);
  private readonly group = inject(CountUpGroup, { optional: true });
  private shown: Record<string, string> = {};
  private job: FrameHandle | null = null;

  constructor() {
    effect(() => {
      const to = this.attrs();
      untracked(() => this.go(to));
    });
    inject(DestroyRef).onDestroy(() => this.job?.stop());
  }

  private go(to: Readonly<Record<string, string>>): void {
    this.job?.stop();
    this.job = null;
    const from = { ...this.shown },
      moves = Object.keys(to).filter((k) => from[k] !== undefined && from[k] !== to[k]);
    Object.keys(to).forEach((k) => {
      if (!this.group?.live || !moves.includes(k)) this.set(k, to[k]!);
    });
    if (!this.group?.live || !moves.length) return;
    this.job = tween(
      this.frames,
      TV_LIVE_MS,
      (k) => moves.forEach((a) => this.set(a, mixPath(from[a]!, to[a]!, k) ?? to[a]!)),
      null,
      tvLiveEase,
      this.scope,
    );
  }
  private set(k: string, v: string): void {
    if (this.shown[k] === v) return;
    this.shown[k] = v;
    this.el.setAttribute(k, v);
  }
}
