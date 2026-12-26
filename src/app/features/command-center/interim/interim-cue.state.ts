import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { InterimStore } from '../../../data/interim.store';
import { clockStr } from '../../../domain/format';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { CountStart } from './count-start.state';
import { Cue, CueKind, cueOf } from './interim-cue.model';

@Injectable({ providedIn: 'root' })
export class InterimCue {
  private readonly store = inject(InterimStore);
  private readonly clock = inject(ServerClock);
  private readonly start = inject(CountStart);
  private readonly interim = computed<Cue>(() => cueOf(this.store.phase(), this.store.left()));
  readonly kind = computed<CueKind>(() =>
    this.interim() === 'off' && this.start.left() !== null ? 'count' : 'interim',
  );
  readonly cue = computed<Cue>(() => (this.kind() === 'count' ? 'count' : this.interim()));
  readonly left = computed(() => (this.kind() === 'count' ? this.start.left() : this.store.left()));
  readonly fromAt = computed(() => {
    const s = this.clock.countingStart();
    return this.kind() === 'count' && s !== null ? clockStr(s) : this.store.fromAt();
  });
  readonly closed = this.clock.closed;
  readonly landing = signal(false);
  private was: Cue = 'off';

  constructor() {
    this.store.watch(this, true);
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
