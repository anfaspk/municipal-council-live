import { computed, DestroyRef, inject, Signal, signal } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { omanHours } from '../../../domain/stats/hour-race';
import { LiveCompareStore } from './live-compare.store';

const TICK = 30 * 1000;
const OMAN_MS = 4 * 60 * 60 * 1000;

export interface HourlyClock {
  year: Signal<number>;
  day: Signal<number>;
}

export function hourlyClock(): HourlyClock {
  const clock = inject(ServerClock),
    store = inject(LiveCompareStore),
    tick = signal(0);
  const timer = setInterval(() => tick.update((n) => n + 1), TICK);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return {
    year: computed(() => {
      const s = clock.votingStart();
      return s === null ? 0 : new Date(s + OMAN_MS).getUTCFullYear();
    }),
    day: computed(() => {
      tick();
      store.data();
      if (clock.phase() !== 'live') return -1;
      return clock.closed() ? 24 : omanHours(clock.now());
    }),
  };
}
