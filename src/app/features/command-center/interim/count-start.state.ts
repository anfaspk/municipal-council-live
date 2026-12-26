import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { countCueOn, CUE_LEAD } from './interim-cue.model';

const CHECK = 60_000;

@Injectable({ providedIn: 'root' })
export class CountStart {
  private readonly clock = inject(ServerClock);
  private readonly now = signal(0);
  readonly left = computed(() => {
    const c = this.clock,
      s = c.countingStart();
    if (s === null || c.phase() !== 'live' || c.counting()) return null;
    const l = Math.max(0, s - this.now());
    return countCueOn(l) ? l : null;
  });

  constructor() {
    effect((onCleanup) => {
      const s = this.clock.countingStart();
      if (s === null || this.clock.counting()) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const step = (): void => {
        const n = this.clock.now(),
          l = s - n;
        this.now.set(n);
        if (l <= 0) return;
        const wait = l > CUE_LEAD ? Math.min(l - CUE_LEAD, CHECK) : l % 1000 || 1000;
        timer = setTimeout(step, wait + 5);
      };
      untracked(step);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
