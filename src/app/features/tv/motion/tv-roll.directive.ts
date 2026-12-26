import { DestroyRef, Directive, effect, ElementRef, inject, input, untracked } from '@angular/core';
import { CountUpGroup } from '../../../shared/motion/count-up.directive';
import { FRAME_SCOPE, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { Roll } from './roll';

@Directive({ selector: '[tvRoll]' })
export class TvRollDirective {
  readonly text = input.required<string>({ alias: 'tvRoll' });

  constructor() {
    const el: Element = inject(ElementRef).nativeElement,
      group = inject(CountUpGroup, { optional: true }),
      roll = new Roll(el, inject(FrameLoop), inject(FRAME_SCOPE));
    let first = true;
    effect(() => {
      const text = this.text();
      untracked(() => {
        if (!first && group?.live) roll.to(text);
        else {
          roll.finish();
          el.textContent = text;
        }
        first = false;
      });
    });
    inject(DestroyRef).onDestroy(() => roll.finish());
  }
}
