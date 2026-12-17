import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../../../core/api/api-client';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { log } from '../../../core/log/log';
import { Poll, PollScheduler } from '../../../core/poll/poll-scheduler';
import { IssueLog } from '../../../data/issue-log';
import { Issue } from '../../../domain/stats/check';
import { Leaving } from '../../../data/leaving';
import { checkDs } from './ds-answers';
import { dsRoute, PATH, SLOW } from './ds.store';
import { askKey, DsAsk, DsAt, DsStats, DsTab, requestOf } from './ds.types';

export interface DsPlaceRead {
  at: DsAt;
  stats: DsStats | null;
}
export type DsPlacesLoad = 'loading' | 'ready' | 'failed';
interface Watch {
  tab: DsTab;
  places: readonly DsAt[];
}
const watchKey = (w: Watch): string => w.tab + '|' + w.places.map((p) => p.scope + p.id).join(',');

@Injectable({ providedIn: 'root' })
export class DsPlacesStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issues = {
    dis: new IssueLog('statistics/disability (places)'),
    year: new IssueLog('statistics/voter/regyear (places)'),
  };
  private readonly leaving = new Leaving<'watch'>();
  private readonly want = signal<Watch | undefined>(undefined, {
    equal: (a, b) => (a && b ? watchKey(a) === watchKey(b) : a === b),
  });
  private readonly cache = signal<ReadonlyMap<string, DsStats>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;

  readonly rows = computed<DsPlaceRead[]>(() => {
    const w = this.want(),
      c = this.cache();
    return w ? w.places.map((at) => ({ at, stats: c.get(this.key(w.tab, at)) ?? null })) : [];
  });
  readonly load = computed<DsPlacesLoad>(() =>
    this.rows().some((r) => r.stats) ? 'ready' : this.fails() ? 'failed' : 'loading',
  );

  constructor() {
    effect(() => {
      const w = this.want();
      untracked(() => this.restart(w));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  watch(tab: DsTab, places: readonly DsAt[] | undefined): void {
    if (places === undefined) return this.leaving.go('watch', () => this.want.set(undefined));
    this.leaving.stay('watch');
    this.want.set({ tab, places });
  }

  private key(tab: DsTab, at: DsAt): string {
    return askKey(this.ask(tab, at)) + ':totals';
  }
  private ask(tab: DsTab, at: DsAt): DsAsk {
    return { tab, at, age: '21plus' };
  }
  private stop(): void {
    this.poll?.stop();
    this.poll = null;
  }
  private restart(w: Watch | undefined): void {
    this.stop();
    this.fails.set(0);
    if (!w) return;
    const key = watchKey(w);
    const poll = this.polls.create({
      every: () => (this.clock.phase() === 'live' ? this.clock.statsEvery() : SLOW),
      run: async (signal) => {
        const ok = await this.fetchAll(w, signal);
        if (signal.aborted) return;
        if (ok) this.fails.set(0);
        else {
          this.fails.update((n) => n + 1);
          throw new Error(PATH[w.tab] + ': no place answered');
        }
      },
      while: () => {
        const now = this.want();
        return !!now && watchKey(now) === key;
      },
    });
    this.poll = poll;
    poll.start();
  }

  private async fetchAll(w: Watch, signal: AbortSignal): Promise<boolean> {
    const got = await Promise.allSettled(
      w.places.map((at) =>
        this.api.get(dsRoute(w.tab, requestOf(this.ask(w.tab, at), false)), { signal }),
      ),
    );
    if (signal.aborted) return false;
    const next = new Map(this.cache()),
      found: Issue[] = [];
    let any = false;
    got.forEach((g, i) => {
      const at = w.places[i]!;
      if (g.status === 'rejected') {
        log.warn(PATH[w.tab] + ' failed', at.scope + ':' + at.id, g.reason);
        return;
      }
      const { value, issues } = checkDs(w.tab, g.value, false);
      found.push(...issues);
      next.set(this.key(w.tab, at), value);
      any = true;
    });
    this.issues[w.tab].report(found);
    this.cache.set(next);
    return any;
  }
}
