import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { Poll, PollScheduler } from '../core/poll/poll-scheduler';
import { clockStr } from '../domain/format';
import { Village, villagesOf } from '../domain/stats/stats';
import { checkWilayat } from '../domain/validate/answers';
import { num } from '../domain/validate/figure';
import { checkVoters } from '../domain/validate/voters-answers';
import { atKey, requestOf, Voters, VtAt } from '../domain/voters/voters';
import { IssueLog } from './issue-log';
import { Leaving } from './leaving';
import { ManualRefresh } from './manual-refresh';

const STALE_POLLS = 2;

export type VotersLoad = 'idle' | 'wait' | 'loading' | 'ready' | 'failed';

interface Entry {
  value: Voters;
  at: number;
}

@Injectable({ providedIn: 'root' })
export class VotersStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issueLog = new IssueLog('voter categories');

  private readonly _at = signal<VtAt | null>(null);
  private readonly cache = signal<ReadonlyMap<string, Entry>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;
  private readonly _villages = signal<ReadonlyMap<number, readonly Village[]>>(new Map());
  private readonly _registered = signal<ReadonlyMap<number, number | null>>(new Map());
  private readonly asked = new Set<number>();
  private readonly leaving = new Leaving<'watch'>();

  readonly refresh = new ManualRefresh(() => this.poll);

  readonly at = this._at.asReadonly();
  readonly open = computed(() => this.clock.phase() === 'live');
  readonly data = computed<Voters | null>(() => {
    const p = this._at();
    return p ? (this.cache().get(atKey(p))?.value ?? null) : null;
  });
  readonly load = computed<VotersLoad>(() => {
    const p = this._at();
    if (!p) return 'idle';
    if (!this.open()) return 'wait';
    if (this.cache().has(atKey(p))) return 'ready';
    return this.fails() ? 'failed' : 'loading';
  });
  readonly updatedAt = computed(() => {
    const p = this._at(),
      e = p ? this.cache().get(atKey(p)) : undefined;
    return e ? clockStr(e.at) : null;
  });
  readonly stale = computed(() => this.load() === 'ready' && this.fails() >= STALE_POLLS);

  constructor() {
    effect(() => {
      const p = this._at(),
        on = this.open();
      untracked(() => this.restart(p && on ? p : null));
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  watch(p: VtAt | null): void {
    if (!p) return this.leaving.go('watch', () => this.follow(null));
    this.leaving.stay('watch');
    this.follow(p);
  }
  private follow(p: VtAt | null): void {
    const was = this._at();
    if (p && was && atKey(p) === atKey(was)) return;
    if (!p && !was) return;
    this._at.set(p);
  }

  retry(): void {
    this.fails.set(0);
    if (this.poll?.running) this.poll.refresh();
    else this.restart(this.open() ? this._at() : null);
  }

  villages(wid: number): readonly Village[] {
    return this._villages().get(wid) ?? [];
  }
  registered(wid: number): number | null {
    return this._registered().get(wid) ?? null;
  }
  wantVillages(wid: number): void {
    if (this.asked.has(wid) || !this.open()) return;
    this.asked.add(wid);
    void this.api
      .get(endpoints.statsWilayat(wid))
      .then((r) => {
        const { value, issues } = checkWilayat(wid, r);
        this.issueLog.report(issues);
        this._villages.update((m) => new Map(m).set(wid, villagesOf(value)));
        this._registered.update((m) => new Map(m).set(wid, num(value.r?.t)));
      })
      .catch((e) => {
        this.asked.delete(wid);
        log.warn('statistics/wilayat failed', wid, e);
      });
  }

  private stop(): void {
    this.poll?.stop();
    this.poll = null;
  }
  private restart(p: VtAt | null): void {
    this.stop();
    this.fails.set(0);
    if (!p) return;
    const key = atKey(p);
    const poll = this.polls.create({
      every: () => this.clock.statsEvery(),
      run: (signal) => this.refresh.run(signal, this.read(p, signal)),
      while: () => {
        const now = this._at();
        return !!now && atKey(now) === key;
      },
    });
    this.poll = poll;
    poll.start();
  }

  private async read(p: VtAt, signal: AbortSignal): Promise<void> {
    try {
      await this.fetch(p, signal);
      this.fails.set(0);
    } catch (err) {
      if (signal.aborted) return;
      this.fails.update((n) => n + 1);
      throw err;
    }
  }

  private async fetch(p: VtAt, signal: AbortSignal): Promise<void> {
    try {
      const r = await this.api.get(endpoints.voterTypes(requestOf(p)), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkVoters(r);
      this.issueLog.report(issues);
      const key = atKey(p),
        old = this.cache().get(key)?.value;
      const same = !!old && JSON.stringify(old) === JSON.stringify(value);
      this.cache.update((m) =>
        new Map(m).set(key, { value: same ? old : value, at: this.clock.now() }),
      );
    } catch (e) {
      if (signal.aborted) return;
      log.warn('statistics/voter/type failed', atKey(p), e);
      throw e;
    }
  }
}
