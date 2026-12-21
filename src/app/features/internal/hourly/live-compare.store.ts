import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../../../core/api/api-client';
import { Endpoint } from '../../../core/api/endpoints';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { log } from '../../../core/log/log';
import { Poll, PollScheduler } from '../../../core/poll/poll-scheduler';
import { CMP_CODES, CmpRequest, CmpResp, Comparison } from '../../../domain/compare/compare';
import { clockStr } from '../../../domain/format';
import { checkComparison } from '../../../domain/validate/compare-answers';
import { IssueLog } from '../../../data/issue-log';
import { Leaving } from '../../../data/leaving';

const liveComparison = (body: CmpRequest): Endpoint<CmpResp> => ({
  path: 'statistics/comparison/live',
  body,
});
const SLOW = 10 * 60 * 1000;

export type LiveLoad = 'loading' | 'ready' | 'failed';
interface Entry {
  value: Comparison;
  at: number;
}

export type LivePlace =
  { scope: 'overall' } | { scope: 'region'; id: number } | { scope: 'wilayat'; id: number };
const keyOf = (p: LivePlace): string =>
  p.scope === 'overall' ? 'o' : (p.scope === 'region' ? 'r' : 'w') + p.id;
export function livePlace(gov: number | null, wil: number | null = null): LivePlace {
  if (wil !== null) return { scope: 'wilayat', id: wil };
  return gov === null ? { scope: 'overall' } : { scope: 'region', id: gov };
}

@Injectable({ providedIn: 'root' })
export class LiveCompareStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issueLog = new IssueLog('comparison/live');
  private readonly leaving = new Leaving<'watch'>();
  private readonly place = signal<LivePlace | undefined>(undefined, {
    equal: (a, b) => (a && keyOf(a)) === (b && keyOf(b)),
  });
  private readonly cache = signal<ReadonlyMap<string, Entry>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;

  private readonly entry = computed(() => {
    const p = this.place();
    return p === undefined ? undefined : this.cache().get(keyOf(p));
  });
  readonly data = computed<Comparison | null>(() => this.entry()?.value ?? null);
  readonly load = computed<LiveLoad>(() =>
    this.entry() ? 'ready' : this.fails() ? 'failed' : 'loading',
  );
  readonly updatedAt = computed(() => {
    const e = this.entry();
    return e ? clockStr(e.at) : null;
  });

  constructor() {
    effect(() => {
      const p = this.place();
      untracked(() => this.restart(p));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  watch(p: LivePlace | undefined): void {
    if (p === undefined) return this.leaving.go('watch', () => this.place.set(undefined));
    this.leaving.stay('watch');
    this.place.set(p);
  }

  retry(): void {
    this.fails.set(0);
    this.poll?.refresh();
  }

  private stop(): void {
    this.poll?.stop();
    this.poll = null;
  }
  private restart(p: LivePlace | undefined): void {
    this.stop();
    this.fails.set(0);
    if (p === undefined) return;
    const poll = this.polls.create({
      every: () => (this.clock.phase() === 'live' ? this.clock.statsEvery() : SLOW),
      run: async (signal) => {
        try {
          await this.fetch(p, signal);
          this.fails.set(0);
        } catch (err) {
          if (signal.aborted) return;
          this.fails.update((n) => n + 1);
          throw err;
        }
      },
      while: () => this.place() === p,
    });
    this.poll = poll;
    poll.start();
  }

  private async fetch(p: LivePlace, signal: AbortSignal): Promise<void> {
    const elections = [...CMP_CODES],
      body: CmpRequest =
        p.scope === 'overall'
          ? { scope: 'overall', elections, hPSL: true }
          : p.scope === 'region'
            ? { scope: 'region', regionId: p.id, elections, hPSL: true }
            : { scope: 'wilayat', wilayatId: p.id, elections, hPSL: true };
    try {
      const r = await this.api.get(liveComparison(body), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkComparison(r);
      this.issueLog.report(issues);
      const key = keyOf(p),
        old = this.cache().get(key)?.value;
      const same = !!old && JSON.stringify(old) === JSON.stringify(value);
      this.cache.update((m) =>
        new Map(m).set(key, { value: same ? old : value, at: this.clock.now() }),
      );
    } catch (e) {
      if (signal.aborted) return;
      log.warn('statistics/comparison/live failed', keyOf(p), e);
      throw e;
    }
  }
}
