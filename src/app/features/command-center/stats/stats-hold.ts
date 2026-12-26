import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ScreenState } from '../../../core/screen/screen.state';
import { OwnFigures } from '../../../data/own-figures';
import { TurnoutStore } from '../../../data/turnout.store';
import { settle } from '../detail/detail-url';
import { DetailState } from '../detail/detail.state';
import { StatsMemo } from './stats-memo';

@Injectable()
export class StatsHold {
  readonly tick = signal(0);

  constructor() {
    const detail = inject(DetailState),
      stats = inject(TurnoutStore),
      screen = inject(ScreenState),
      memo = inject(StatsMemo),
      own = inject(OwnFigures),
      gone = inject(DestroyRef);
    stats.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'villages' || e.type === 'village') this.tick.update((n) => n + 1);
    });
    effect(() => {
      const at = detail.at();
      if (screen.heading() !== 'stats') return;
      untracked(() => {
        stats.needRegions(this, at ? [+at.gov] : []);
        stats.focus(at?.wil === undefined ? null : at, own);
        memo.watch(at?.wil ?? null, at?.vil ?? null);
      });
    });
    gone.onDestroy(() => {
      stats.focus(null);
      stats.release(this);
      memo.unwatch();
    });
    effect(() => {
      const at = detail.at();
      this.tick();
      if (!at) return;
      const g = stats.gov(at.gov);
      if (!g) {
        if (stats.ready()) untracked(() => detail.close());
        return;
      }
      const next = settle(
        at,
        g.wils.length ? g.wils.map((w) => w.id) : undefined,
        at.wil === undefined ? undefined : stats.villages(at.wil)?.map((v) => v.id),
      );
      if (next !== at) untracked(() => detail.sibling(next));
    });
  }
}
