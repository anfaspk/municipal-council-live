import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { Poll, PollScheduler } from '../core/poll/poll-scheduler';
import { CMP_CODES, CmpRequest, CmpScope, Comparison } from '../domain/compare/compare';
import { clockStr } from '../domain/format';
import { checkComparison } from '../domain/validate/compare-answers';
import { IssueLog } from './issue-log';

const REFRESH = 10 * 60 * 1000;
const STALE_POLLS = 2;

export interface CmpPlace {
  scope: CmpScope;
  id: number;
}
export const keyOf = (p: CmpPlace): string => p.scope + ':' + p.id;
export const requestOf = (p: CmpPlace): CmpRequest =>
  p.scope === 'overall'
    ? { scope: 'overall', elections: [...CMP_CODES] }
    : p.scope === 'region'
      ? { scope: 'region', regionId: p.id, elections: [...CMP_CODES] }
      : { scope: 'wilayat', wilayatId: p.id, elections: [...CMP_CODES] };

export type CompareLoad = 'idle' | 'loading' | 'ready' | 'failed';

interface Entry {
  value: Comparison;
  at: number;
}

@Injectable({ providedIn: 'root' })
export class CompareStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issueLog = new IssueLog('comparison');

  private readonly _place = signal<CmpPlace | null>(null);
  private readonly cache = signal<ReadonlyMap<string, Entry>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;

  readonly place = this._place.asReadonly();
  readonly data = computed<Comparison | null>(() => {
    const p = this._place();
    return p ? (this.cache().get(keyOf(p))?.value ?? null) : null;
  });
  readonly load = computed<CompareLoad>(() => {
    const p = this._place();
    if (!p) return 'idle';
    if (this.cache().has(keyOf(p))) return 'ready';
    return this.fails() ? 'failed' : 'loading';
  });
  readonly updatedAt = computed(() => {
    const p = this._place(),
      e = p ? this.cache().get(keyOf(p)) : undefined;
    return e ? clockStr(e.at) : null;
  });
  readonly stale = computed(() => {
    const p = this._place();
    return !!p && this.cache().has(keyOf(p)) && this.fails() >= STALE_POLLS;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  watch(p: CmpPlace | null): void {
    const was = this._place();
    if (p && was && keyOf(p) === keyOf(was)) return;
    if (!p && !was) return;
    this._place.set(p);
    this.restart();
  }

  retry(): void {
    this.fails.set(0);
    if (this.poll?.running) this.poll.refresh();
    else this.restart();
  }

  private stop(): void {
    this.poll?.stop();
    this.poll = null;
  }
  private every(): number {
    return Math.max(this.clock.statsEvery(), REFRESH);
  }
  private restart(): void {
    this.stop();
    this.fails.set(0);
    const p = this._place();
    if (!p) return;
    const key = keyOf(p);
    const poll = this.polls.create({
      every: () => {
        const e = this.cache().get(key),
          left = e ? this.every() - (this.clock.now() - e.at) : 0;
        return left > 0 ? Math.max(1000, left) : this.every();
      },
      run: async (signal) => {
        const e = this.cache().get(key);
        if (e && this.clock.now() - e.at < this.every()) return;
        try {
          await this.fetch(p, signal);
          this.fails.set(0);
        } catch (err) {
          if (signal.aborted) return;
          this.fails.update((n) => n + 1);
          throw err;
        }
      },
      while: () => {
        const now = this._place();
        return !!now && keyOf(now) === key;
      },
    });
    this.poll = poll;
    poll.start();
  }

  private async fetch(p: CmpPlace, signal: AbortSignal): Promise<void> {
    try {
      const r = await this.api.get(endpoints.statsComparison(requestOf(p)), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkComparison(r);
      this.issueLog.report(issues);
      this.cache.update((m) => new Map(m).set(keyOf(p), { value, at: this.clock.now() }));
    } catch (e) {
      if (signal.aborted) return;
      log.warn('statistics/comparison failed', keyOf(p), e);
      throw e;
    }
  }
}
