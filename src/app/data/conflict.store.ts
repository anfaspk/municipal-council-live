import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { Poll, PollScheduler } from '../core/poll/poll-scheduler';
import {
  CDraw,
  CTie,
  drawFromCount,
  drawKey,
  tieInfoOf,
  tieReopened,
} from '../domain/conflict/conflict';
import { checkConflictInfo } from '../domain/validate/conflict-answers';
import type { CWil } from '../domain/count/count';
import { CountStore } from './count.store';
import { IssueLog } from './issue-log';
import { Leaving } from './leaving';

const RECHECKS = 3;

@Injectable({ providedIn: 'root' })
export class ConflictStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly issueLog = new IssueLog('conflict');
  private readonly _draws = signal<ReadonlyMap<number, CDraw>>(new Map());
  readonly draws = this._draws.asReadonly();
  private readonly _ties = signal<ReadonlyMap<number, CTie>>(new Map());
  readonly ties = this._ties.asReadonly();
  private readonly polls = inject(PollScheduler);
  private poll: Poll | null = null;
  private watched: number | null = null;
  private readonly leaving = new Leaving<'watch'>();

  private readonly busy = new Map<number, AbortController>();
  private readonly failed = new Map<number, number>();
  private seq = 0;
  private readonly applied = new Map<number, number>();

  constructor() {
    const count = inject(CountStore);
    effect(() => {
      this.recheck();
      const read = [...this._draws()].map(([id, d]) => ({ id, d, w: count.wilById(id) }));
      untracked(() => {
        for (const { id, d, w } of read) if (w) this.follows(id, d, w);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.poll?.stop();
      clearTimeout(this.recheckT);
    });
  }

  private readonly told = new Map<number, 'past' | 'drawn'>();
  private readonly tries = new Map<string, number>();
  private readonly recheck = signal(0);
  private recheckT: ReturnType<typeof setTimeout> | undefined;
  private follows(id: number, d: CDraw, w: CWil): void {
    const told = this.told.get(id);
    if (told && !w.drawn && (told === 'drawn' || tieReopened(w))) return this.forget(id);
    if (!w.drawn) {
      if (!tieReopened(w)) this.told.set(id, 'past');
      return;
    }
    this.told.set(id, 'drawn');
    const own = drawFromCount(w),
      key = own && drawKey(own) !== drawKey(d) ? drawKey(own) + '|' + drawKey(d) : null,
      n = key ? (this.tries.get(key) ?? 0) : RECHECKS;
    if (!key || n >= RECHECKS || this.busy.has(id)) return;
    this.tries.set(key, n + 1);
    this.ask(id);
    clearTimeout(this.recheckT);
    this.recheckT = setTimeout(
      () => this.recheck.update((x) => x + 1),
      this.clock.countEvery('slow'),
    );
  }

  watch(id: number | null): void {
    if (id === null) return this.leaving.go('watch', () => this.follow(null));
    this.leaving.stay('watch');
    this.follow(id);
  }
  private follow(id: number | null): void {
    const want = id !== null && !this._draws().has(id) ? id : null;
    if (want === this.watched && (want === null || this.poll?.running)) return;
    this.poll?.stop();
    this.poll = null;
    this.watched = want;
    if (want === null) return;
    this.poll = this.polls.create({
      every: () => this.clock.countEvery('fast'),
      run: (signal) => this.pull(want, signal),
      while: () => this.watched === want && !this._draws().has(want),
    });
    this.poll.start();
  }

  want(id: number): void {
    if (this._draws().has(id) || this.busy.has(id)) return;
    const at = this.failed.get(id);
    if (at !== undefined && performance.now() - at < this.clock.countEvery('fast')) return;
    this.ask(id);
  }
  private ask(id: number): void {
    const ctrl = new AbortController();
    this.busy.set(id, ctrl);
    void this.fetch(id, ctrl);
  }

  forget(id: number): void {
    this.busy.get(id)?.abort();
    this.busy.delete(id);
    this.failed.delete(id);
    this.told.delete(id);
    this.applied.set(id, ++this.seq);
    if (!this._draws().has(id)) return;
    const without = <T>(all: ReadonlyMap<number, T>) => new Map([...all].filter(([k]) => k !== id));
    this._draws.update(without);
    this._ties.update(without);
  }

  private async read(id: number, signal: AbortSignal): Promise<{ t: CTie; n: number }> {
    const n = ++this.seq;
    const r = await this.api.get(endpoints.conflictInfo(id), { signal });
    const { value, issues, other } = checkConflictInfo(id, r);
    this.issueLog.report(issues);
    if (other) throw new Error('conflict/get/info: the answer is for another wilayat');
    return { t: tieInfoOf(id, value, this._ties().get(id)), n };
  }
  private keep({ t, n }: { t: CTie; n: number }): void {
    if (n < (this.applied.get(t.wid) ?? 0)) return;
    this.applied.set(t.wid, n);
    if (this._ties().get(t.wid) !== t) this._ties.update((m) => new Map(m).set(t.wid, t));
    const d = t.draw;
    if (d && this._draws().get(t.wid) !== d) this._draws.update((m) => new Map(m).set(t.wid, d));
  }

  private async pull(id: number, signal: AbortSignal): Promise<void> {
    try {
      const read = await this.read(id, signal);
      if (signal.aborted || this.watched !== id) return;
      this.keep(read);
    } catch (e) {
      if (signal.aborted) return;
      log.warn('conflict/info failed', id, e);
      throw e;
    }
  }

  private async fetch(id: number, ctrl: AbortController): Promise<void> {
    try {
      const read = await this.read(id, ctrl.signal);
      if (this.busy.get(id) !== ctrl) return;
      this.keep(read);
      if (!this._draws().has(id)) throw new Error('conflict/get/info: no draw result yet');
      this.failed.delete(id);
    } catch (e) {
      if (this.busy.get(id) !== ctrl || ctrl.signal.aborted) return;
      this.failed.set(id, performance.now());
      log.warn('conflict/info failed', id, e);
    } finally {
      if (this.busy.get(id) === ctrl) this.busy.delete(id);
    }
  }
}
