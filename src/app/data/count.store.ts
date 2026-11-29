import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import { API_BASE } from '../core/api/api-base';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { PollScheduler } from '../core/poll/poll-scheduler';
import { forgetDown, watchDown } from '../core/screen/error-page';
import { clockStr } from '../domain/format';
import {
  CGov,
  CNat,
  countNat,
  CountOverallResp,
  CountRegionResp,
  CWil,
  CWilRow,
} from '../domain/count/count';
import { checkCount, checkCountRows } from '../domain/count/check';
import { indexCount } from '../domain/count/count-index';
import { CountEvent, countComplete } from '../domain/count/diff';
import { fillCount } from '../domain/count/fill';
import { reduceCount } from '../domain/count/reduce';
import * as pace from '../domain/count/speed';
import { detailStep, regionStep } from '../domain/count/steps';
import { VoteHistory } from '../domain/count/leading';
import { num } from '../domain/stats/stats';
import { Issue } from '../domain/stats/check';
import { checkCountOverall, checkCountRegion, checkCountWilayat } from '../domain/validate/answers';
import { log } from '../core/log/log';
import { CountReads, Read } from './count-reads';
import { IssueLog } from './issue-log';
import { StaleClock } from './stale-clock';
import { TurnoutStore } from './turnout.store';

export type CountStoreEvent =
  { type: 'ready' } | { type: 'poll'; events: CountEvent[]; complete: boolean };

const STALE_POLLS = 3;

@Injectable({ providedIn: 'root' })
export class CountStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly turnout = inject(TurnoutStore);

  readonly events = new Subject<CountStoreEvent>();
  readonly history = new VoteHistory();

  private readonly state = signal<CGov[]>([]);
  private readonly index = computed(() => indexCount(this.state()));
  private filled: CGov[] = [];
  private readonly shown = computed(() => (this.filled = fillCount(this.state(), this.filled)));
  private readonly shownIndex = computed(() => indexCount(this.shown()));
  private readonly _ready = signal(false);
  private readonly _done = signal(false);
  private readonly _in = signal(false);
  readonly regionsIn = this._in.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly done = this._done.asReadonly();
  private readonly _updatedAt = signal(0);
  private readonly fresh = new StaleClock(
    () => STALE_POLLS * this.every(),
    () => this.poll.running,
  );
  readonly updatedAt = this._updatedAt.asReadonly();
  readonly stale = this.fresh.on;
  readonly staleAt = computed(() =>
    this.stale() && this._updatedAt() ? clockStr(this._updatedAt()) : null,
  );
  private leadN = 0;
  private registered = 0;
  private regAsked = false;
  private focusGov: string | null = null;
  private need: number | null = null;
  private readonly reads = new CountReads();
  private lastOverall: CountOverallResp | null = null;
  private readonly lastRegion = new Map<number, CountRegionResp>();
  private readonly rows = new Map<string, CWilRow>();
  private readonly fixed = new Map<string, Issue[]>();
  private readonly issues = new IssueLog('counting');
  private readonly poll = inject(PollScheduler).create({
    every: () => this.beat(),
    run: (signal) => this.pull(signal),
    spread: () => {
      const c = this.clock.countingStart(),
        every = this.clock.countEvery('fast');
      return c !== null && this.clock.now() - c < every ? every : 0;
    },
  });
  private moves = new AbortController();

  private readonly owners = new Set<object>();
  private readonly wanted = signal(0);
  private readonly screens = new Set<object>();
  private readonly screenN = signal(0);
  private readonly holds = new Set<() => boolean>();

  get govs(): CGov[] {
    return this.shown();
  }
  every(): number {
    const focus = this.focusGov ? this.state().find((g) => g.id === this.focusGov) : undefined;
    return Math.min(
      this.clock.countEvery(pace.overallSpeed(this.lastOverall)),
      focus ? this.regionEvery(focus.apiId, true) : Infinity,
      this.need !== null ? this.listEvery(this.need) : Infinity,
    );
  }
  start(owner: object, screen = false): void {
    this.owners.add(owner);
    if (screen) this.screens.add(owner);
    this.wanted.set(this.owners.size);
    this.screenN.set(this.screens.size);
    this.sync();
  }
  stop(owner: object): void {
    this.owners.delete(owner);
    this.screens.delete(owner);
    this.wanted.set(this.owners.size);
    this.screenN.set(this.screens.size);
    this.sync();
  }
  private sync(): void {
    const on = this.owners.size > 0 && this.clock.counting();
    if (on === this.poll.running) return;
    if (on) {
      this.fresh.arm();
      this.poll.start();
    } else {
      this.poll.stop();
      this.moves.abort();
      this.moves = new AbortController();
      this.fresh.stop();
    }
  }

  constructor() {
    effect(() => {
      this.wanted();
      this.clock.counting();
      untracked(() => this.sync());
    });
    effect((onCleanup) => {
      if (!this.screenN() || !this.clock.counting()) return;
      if (this._ready()) return forgetDown();
      onCleanup(watchDown(API_BASE + '/' + endpoints.countOverall.path));
    });
  }
  holdDetails(check: () => boolean): () => void {
    this.holds.add(check);
    return () => this.holds.delete(check);
  }
  focus(gid: string | null): void {
    this.focusGov = gid;
    const g = gid ? this.state().find((x) => x.id === gid) : undefined;
    if (g) this.move(this.regionRead(g.apiId, true));
  }
  want(id: number | null): void {
    this.need = id;
    this.move(this.listNow());
  }

  national(): CNat {
    return countNat(this.shown(), this.registered, this.leadN);
  }
  all(): CWil[] {
    return this.shown().flatMap((g) => g.wil);
  }
  gov(id: string): CGov | null {
    return this.shownIndex().gov(id);
  }
  wil(gid: string, n: string): CWil | null {
    const g = this.shownIndex().gov(gid);
    return g?.wil.find((w) => w.n === n) ?? null;
  }
  wilById(id: number): CWil | null {
    return this.shownIndex().wil(id);
  }

  private beat(): number {
    const govs = this.state();
    if (govs.some((g) => !this.lastRegion.has(g.apiId))) return pace.MIN_BEAT;
    return Math.min(
      this.clock.countEvery('fast'),
      pace.spreadBeat(this.clock.countEvery('slow'), govs.length || 1),
    );
  }
  private regionEvery(id: number, focused = false): number {
    const speed = pace.regionSpeed(this.lastRegion.get(id));
    return this.clock.countEvery(focused || speed === 'final' ? speed : 'slow');
  }
  private listEvery(id: number): number {
    return this.clock.countEvery(
      pace.wilayatSpeed(this.rows.get('w' + id) ?? this.rows.get('r' + id)),
    );
  }

  private move(read: Read | null): void {
    if (!read || !this._ready() || !this.poll.running) return;
    this.run([read], this.moves.signal).catch(() => undefined);
  }

  private async pull(signal: AbortSignal): Promise<void> {
    this.askRegistered(signal);
    const now = this.clock.now(),
      fid = this.focusGov !== null && /^\d+$/.test(this.focusGov) ? Number(this.focusGov) : null,
      other = this.state()
        .filter(
          (g) => g.apiId !== fid && this.reads.due('r' + g.apiId, this.regionEvery(g.apiId), now),
        )
        .sort((a, b) => this.reads.at('r' + a.apiId) - this.reads.at('r' + b.apiId))[0],
      due = [
        this.reads.due('o', this.clock.countEvery(pace.overallSpeed(this.lastOverall)), now)
          ? this.overallRead()
          : null,
        fid !== null ? this.regionRead(fid, true) : null,
        other ? this.regionRead(other.apiId) : null,
        this.listNow(),
      ].filter((r): r is Read => !!r);
    if (due.length) await this.run(due, signal);
  }
  private listNow(): Read | null {
    return this.need !== null && ![...this.holds].some((h) => h())
      ? this.listRead(this.need)
      : null;
  }

  private async run(reads: Read[], signal: AbortSignal): Promise<void> {
    const now = this.clock.now(),
      answers = await Promise.allSettled(
        reads.map((r) => this.reads.ask(r.key, now, () => r.get(signal), signal)),
      );
    if (signal.aborted) return;
    const evs: CountEvent[] = [],
      first = !this._ready();
    let ok = 0;
    answers.forEach((a, i) => {
      const r = reads[i]!;
      if (a.status === 'rejected') return log.warn(r.fail, a.reason);
      ok++;
      if (r.key[0] === 'w' && [...this.holds].some((h) => h())) return this.reads.again(r.key);
      r.apply(a.value, evs);
    });
    this.issues.report([
      ...[...this.fixed.values()].flat(),
      ...checkCountRows(this.rows.values()),
      ...checkCount(this.state()),
    ]);
    if (!ok) throw new Error(reads.map((r) => r.key).join(',') + ': no answer');
    if (first && !this.lastOverall) return;
    this._updatedAt.set(this.clock.now());
    this.fresh.arm();
    const was = this._done();
    if (!was && countComplete(this.state())) this._done.set(true);
    if (first) {
      this._ready.set(true);
      this.events.next({ type: 'ready' });
    } else this.events.next({ type: 'poll', events: evs, complete: !was && this._done() });
    this.focus(this.focusGov);
    this.move(this.listNow());
  }

  private overallRead(): Read {
    return {
      key: 'o',
      fail: 'counting/overall failed',
      get: (signal) => this.api.get(endpoints.countOverall, { signal }),
      apply: (a) => {
        const o = this.checked('o', checkCountOverall(a as CountOverallResp));
        this.lastOverall = a as CountOverallResp;
        this.state.set(reduceCount(this.state(), { overall: o }));
      },
    };
  }
  private regionRead(id: number, focused = false): Read | null {
    const key = 'r' + id;
    if (!this.reads.due(key, this.regionEvery(id, focused), this.clock.now())) return null;
    return {
      key,
      fail: 'counting/region failed',
      get: (signal) => this.api.get(endpoints.countRegion(id), { signal }),
      apply: (a, evs) => {
        const r = this.checked(key, checkCountRegion(id, a as CountRegionResp)),
          firstRead = !this.lastRegion.has(id),
          step = regionStep(this.state(), new Map([[id, r]]));
        this.lastRegion.set(id, a as CountRegionResp);
        if (this.state().every((g) => this.lastRegion.has(g.apiId))) this._in.set(true);
        this.state.set(step.govs);
        (r.cIWL || []).forEach((row) => row?.w && this.rows.set('r' + row.w.i, row));
        const w = 'w' + this.need;
        if (step.wanted.includes(this.need!) && this.reads.at(w) < this.reads.at(key))
          this.reads.again(w);
        const told = !firstRead || this.state().find((g) => g.apiId === id)?.id === this.focusGov;
        if (told) this.collect(evs, step.events);
      },
    };
  }
  private listRead(id: number): Read | null {
    const key = 'w' + id;
    if (!this.index().wil(id) || !this.reads.due(key, this.listEvery(id), this.clock.now()))
      return null;
    return {
      key,
      fail: 'counting/wilayat failed',
      get: (signal) => this.api.get(endpoints.countWilayat(id), { signal }),
      apply: (a, evs) => {
        const row = this.checked(key, checkCountWilayat(id, a as CWilRow));
        this.rows.set(key, row);
        if (!row.lCL?.length) return;
        const listed = detailStep(this.state(), new Map([[id, row]]));
        this.state.set(listed.govs);
        this.history.record(listed.govs, this.clock.now());
        this.collect(evs, listed.events);
      },
    };
  }

  private askRegistered(signal: AbortSignal): void {
    const n = this.turnout.national();
    if (!this.registered && this.turnout.ready() && !n.unread.includes('registered'))
      this.registered = n.registered;
    if (this.registered || this.regAsked) return;
    this.api.get(endpoints.statsOverall, { signal }).then(
      (o) => {
        this.regAsked = true;
        this.registered = num(o.r?.t) ?? 0;
      },
      () => {
      },
    );
  }

  private checked<T>(key: string, c: { value: T; issues: Issue[] }): T {
    this.fixed.set(key, c.issues);
    return c.value;
  }

  private collect(evs: CountEvent[], found: CountEvent[]): void {
    found.forEach((e) => {
      if (e.type === 'lead') this.leadN++;
      evs.push(e);
    });
  }
}
