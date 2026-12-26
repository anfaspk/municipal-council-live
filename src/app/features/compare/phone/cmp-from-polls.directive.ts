import { afterRenderEffect, Directive, ElementRef, inject, input } from '@angular/core';
import type { CmpElection } from '../../../domain/compare/compare';
import { FRAME_SCOPE, FrameLoop } from '../../../shared/motion/frame-loop.service';

@Directive({ selector: '[cmpFromPolls]', host: { '(click)': 'place()' } })
export class CmpFromPollsDirective {
  readonly els = input.required<readonly CmpElection[]>();
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly scope = inject(FRAME_SCOPE);
  private placed: Element | null = null;

  constructor() {
    afterRenderEffect(() => {
      this.els();
      this.placed = null;
      this.place();
    });
  }

  protected place(): void {
    let box: Element | null = null,
      by = 0;
    this.frames.once(
      {
        read: () => {
          box = this.host.querySelector('.cmp-hscroll');
          const polls = box?.querySelector('.cmp-cg.mark');
          if (!box || !polls || box === this.placed) return void (box = null);
          const at = polls.getBoundingClientRect();
          by = at.left - at.width - box.getBoundingClientRect().left;
        },
        write: () => {
          if (!box) return;
          this.placed = box;
          box.scrollLeft += by;
        },
      },
      this.scope,
    );
  }
}
