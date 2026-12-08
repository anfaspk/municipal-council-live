import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { InterimStore } from '../../../data/interim.store';
import { clockStr } from '../../../domain/format';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { countCueOn, Cue, CueKind, cueOf } from './interim-cue.model';

@Injectable({ providedIn: 'root' })
export class InterimCue {
  private readonly store = inject(InterimStore);
  private readonly clock = inject(ServerClock);
  private readonly now = signal(0);
  private readonly countLeft = computed(() => {
    const c = this.clock,
      s = c.countingStart();
    return s === null || c.phase() !== 'live' || c.counting() ? null : Math.max(0, s - this.now());
  });
  private readonly interim = computed<Cue>(() => cueOf(this.store.phase(), this.store.left()));
  readonly kind = computed<CueKind>(() =>
    this.interim() === 'off' && countCueOn(this.countLeft()) ? 'count' : 'interim',
  );
  readonly cue = computed<Cue>(() => (this.kind() === 'count' ? 'count' : this.interim()));
  readonly left = computed(() => (this.kind() === 'count' ? this.countLeft() : this.store.left()));
  readonly fromAt = computed(() => {
    const s = this.clock.countingStart();
    return this.kind() === 'count' && s !== null ? clockStr(s) : this.store.fromAt();
  });
  readonly closed = this.clock.closed;
  readonly landing = signal(false);
  private was: Cue = 'off';

  constructor() {
    this.store.watch(this, true);
    effect((onCleanup) => {
      const s = this.clock.countingStart();
      if (s === null || this.clock.counting()) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const step = (): void => {
        const n = this.clock.now(),
          l = s - n;
        this.now.set(n);
        if (l <= 0) return;
        const r = l % 1000;
        timer = setTimeout(step, (r === 0 ? 1000 : r) + 5);
      };
      untracked(step);
      onCleanup(() => clearTimeout(timer));
    });
    effect(() => {
      const cue = this.cue();
      untracked(() => {
        if (this.was === 'count' && cue === 'open' && !reducedMotion()) this.landing.set(true);
        if (cue === 'count') this.landing.set(false);
        this.was = cue;
      });
    });
  }
}
