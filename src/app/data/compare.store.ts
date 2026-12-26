import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { Poll, PollScheduler } from '../core/poll/poll-scheduler';
import { CMP_CODES, CmpRequest, CmpScope, Comparison, liveGain } from '../domain/compare/compare';
import { clockStr } from '../domain/format';
import { checkComparison } from '../domain/validate/compare-answers';
import { IssueLog } from './issue-log';
import { ManualRefresh } from './manual-refresh';

const REFRESH = 10 * 60 * 1000;
const SETTLING = 60 * 60 * 1000;
const MANUAL = 60 * 1000;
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
  live: boolean;
  gain: number | null;
  since: number;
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

  readonly refresh = new ManualRefresh(() => this.poll);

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
  readonly asOf = computed(() => {
    const p = this._place();
    return p ? (this.cache().get(keyOf(p))?.at ?? null) : null;
  });
  readonly updatedAt = computed(() => {
    const at = this.asOf();
    return at === null ? null : clockStr(at);
  });
  readonly live = computed(() => this.clock.phase() === 'live' && !this.clock.closed());
  readonly gain = computed(() => {
    const p = this._place(),
      e = p ? this.cache().get(keyOf(p)) : undefined;
    return this.live() && e?.live && e.gain !== null
      ? { votes: e.gain, since: clockStr(e.since) }
      : null;
  });
  readonly stale = computed(() => {
    const p = this._place();
    return !!p && this.cache().has(keyOf(p)) && this.fails() >= STALE_POLLS;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
    let was: boolean | null = null;
    effect(() => {
      const on = this.live();
      if (was !== null && was !== on) untracked(() => this.poll?.refresh());
      was = on;
    });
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
    return this.live() || this.settling() ? this.clock.statsEvery() : REFRESH;
  }
  private settling(): boolean {
    const end = this.clock.votingEnd();
    return this.clock.closed() && end !== null && this.clock.now() - end < SETTLING;
  }
  private left(e: Entry | undefined): number {
    if (!e || e.live !== this.live()) return 0;
    return this.every() - (this.clock.now() - e.at);
  }
  private restart(): void {
    this.stop();
    this.fails.set(0);
    const p = this._place();
    if (!p) return;
    const key = keyOf(p);
    const poll = this.polls.create({
      every: () => {
        const left = this.left(this.cache().get(key));
        return left > 0 ? Math.max(1000, left) : this.every();
      },
      run: (signal) => this.refresh.run(signal, this.read(p, signal, this.refresh.asking)),
      while: () => {
        const now = this._place();
        return !!now && keyOf(now) === key;
      },
    });
    this.poll = poll;
    poll.start();
  }

  private async read(p: CmpPlace, signal: AbortSignal, asked: boolean): Promise<void> {
    const e = this.cache().get(keyOf(p)),
      old = !!e && asked && this.clock.now() - e.at >= MANUAL;
    if (!old && this.left(e) > 0) return;
    try {
      await this.fetch(p, signal);
      this.fails.set(0);
    } catch (err) {
      if (signal.aborted) return;
      this.fails.update((n) => n + 1);
      throw err;
    }
  }

  private async fetch(p: CmpPlace, signal: AbortSignal): Promise<void> {
    try {
      const r = await this.api.get(endpoints.statsComparison(requestOf(p)), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkComparison(r);
      this.issueLog.report(issues);
      const key = keyOf(p),
        live = this.live(),
        old = this.cache().get(key),
        gain = live && old?.live ? liveGain(old.value, value) : null;
      this.cache.update((m) =>
        new Map(m).set(key, { value, at: this.clock.now(), live, gain, since: old?.at ?? 0 }),
      );
    } catch (e) {
      if (signal.aborted) return;
      log.warn('statistics/comparison failed', keyOf(p), e);
      throw e;
    }
  }
}
