import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../../../core/api/api-client';
import { Endpoint } from '../../../core/api/endpoints';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { log } from '../../../core/log/log';
import { Poll, PollScheduler } from '../../../core/poll/poll-scheduler';
import { clockStr } from '../../../domain/format';
import { IssueLog } from '../../../data/issue-log';
import { Leaving } from '../../../data/leaving';
import { checkDs } from './ds-answers';
import { askKey, DsAsk, DsRequest, DsResp, DsStats, DsTab, requestOf } from './ds.types';

export const PATH: Record<DsTab, string> = {
  dis: 'statistics/disability',
  year: 'statistics/voter/regyear',
};
export const dsRoute = (tab: DsTab, body: DsRequest): Endpoint<DsResp> => ({
  path: PATH[tab],
  body,
});
export const SLOW = 10 * 60 * 1000;

export type DsLoad = 'loading' | 'ready' | 'failed';
interface Entry {
  value: DsStats;
  at: number;
}

@Injectable({ providedIn: 'root' })
export class DsStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issues = {
    dis: new IssueLog('statistics/disability'),
    year: new IssueLog('statistics/voter/regyear'),
  };
  private readonly leaving = new Leaving<'watch'>();
  private readonly ask = signal<DsAsk | undefined>(undefined, {
    equal: (a, b) => (a && b ? askKey(a) === askKey(b) : a === b),
  });
  private readonly cache = signal<ReadonlyMap<string, Entry>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;

  private readonly entry = computed(() => {
    const a = this.ask();
    return a ? this.cache().get(askKey(a)) : undefined;
  });
  readonly data = computed<DsStats | null>(() => this.entry()?.value ?? null);
  readonly load = computed<DsLoad>(() =>
    this.entry() ? 'ready' : this.fails() ? 'failed' : 'loading',
  );
  readonly stale = computed(() => !!this.entry() && this.fails() > 0);
  readonly updatedAt = computed(() => {
    const e = this.entry();
    return e ? clockStr(e.at) : null;
  });

  constructor() {
    effect(() => {
      const a = this.ask();
      untracked(() => this.restart(a));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  watch(a: DsAsk | undefined): void {
    if (a === undefined) return this.leaving.go('watch', () => this.ask.set(undefined));
    this.leaving.stay('watch');
    this.ask.set(a);
  }

  retry(): void {
    this.fails.set(0);
    this.poll?.refresh();
  }

  private stop(): void {
    this.poll?.stop();
    this.poll = null;
  }
  private restart(a: DsAsk | undefined): void {
    this.stop();
    this.fails.set(0);
    if (!a) return;
    const key = askKey(a);
    const poll = this.polls.create({
      every: () => (this.clock.phase() === 'live' ? this.clock.statsEvery() : SLOW),
      run: async (signal) => {
        try {
          await this.fetch(a, key, signal);
          this.fails.set(0);
        } catch (err) {
          if (signal.aborted) return;
          this.fails.update((n) => n + 1);
          throw err;
        }
      },
      while: () => {
        const now = this.ask();
        return !!now && askKey(now) === key;
      },
    });
    this.poll = poll;
    poll.start();
  }

  private async fetch(a: DsAsk, key: string, signal: AbortSignal): Promise<void> {
    try {
      const r = await this.api.get(dsRoute(a.tab, requestOf(a)), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkDs(a.tab, r);
      this.issues[a.tab].report(issues);
      const old = this.cache().get(key)?.value;
      const same = !!old && JSON.stringify(old) === JSON.stringify(value);
      this.cache.update((m) =>
        new Map(m).set(key, { value: same ? old : value, at: this.clock.now() }),
      );
    } catch (e) {
      if (signal.aborted) return;
      log.warn(PATH[a.tab] + ' failed', key, e);
      throw e;
    }
  }
}
