import { Directive, effect, ElementRef, inject, input, untracked } from '@angular/core';
import { CountUpGroup } from '../../../shared/motion/count-up.directive';
import { TV_LIVE_CSS, TV_LIVE_MS } from './tv-live';

@Directive({ selector: '[tvBar]' })
export class TvBarDirective {
  readonly length = input.required<string>({ alias: 'tvBar' });

  constructor() {
    const el: HTMLElement = inject(ElementRef).nativeElement,
      group = inject(CountUpGroup, { optional: true });
    let was = 0;
    effect(() => {
      const now = parseFloat(this.length());
      untracked(() => {
        if (group?.live && was > 0 && now > 0 && was !== now)
          el.animate?.([{ transform: `scaleX(${was / now})` }, { transform: 'none' }], {
            duration: TV_LIVE_MS,
            easing: TV_LIVE_CSS,
          });
        was = now;
      });
    });
  }
}
