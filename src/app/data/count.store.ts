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
import { indexCount } from '../domain/count/count-index';
import { CountEvent, countComplete } from '../domain/count/diff';
import { fillCount } from '../domain/count/fill';
import * as pace from '../domain/count/speed';
import { VoteHistory } from '../domain/count/leading';
import { log } from '../core/log/log';
import { CountAge } from './count-age';
import { CountAnswers } from './count-answers';
import { CountReads, Read } from './count-reads';
import { CountRegistered } from './count-registered';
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

  private readonly reads = new CountReads();
  private readonly got = new CountAnswers(this.reads, () => this.need);
  private filled: CGov[] = [];
  private readonly shown = computed(
    () => (this.filled = fillCount(this.got.state(), this.filled, this._ready())),
  );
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
  private readonly age = new CountAge();
  readonly stale = computed(() => this.fresh.on() || this.age.since() !== null);
  readonly staleAt = computed(() => {
    const at = this.age.since() ?? (this.fresh.on() ? this._updatedAt() : 0);
    return at ? clockStr(at) : null;
  });
  private leadN = 0;
  private readonly registered = new CountRegistered(this.turnout, this.api);
  private focusGov: string | null = null;
  private need: number | null = null;
  private alone = false;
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
    const focus = this.focusGov ? this.got.state().find((g) => g.id === this.focusGov) : undefined;
    return Math.min(
      this.clock.countEvery(pace.overallSpeed(this.got.lastOverall)),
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
    const last = this.screens.delete(owner) && !this.screens.size;
    this.wanted.set(this.owners.size);
    this.screenN.set(this.screens.size);
    this.sync();
    if (last) {
      this.focusGov = null;
      this.want(null);
    }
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
    this.look();
    const g = gid ? this.got.state().find((x) => x.id === gid) : undefined;
    if (g) this.move(this.regionRead(g.apiId, true));
  }
  want(id: number | null, alone = false): void {
    const old = this.need;
    this.need = id;
    this.alone = alone;
    this.look();
    if (old !== null && old !== id) {
      const evs: CountEvent[] = [];
      this.collect(evs, this.got.letGo(old));
      if (evs.length) this.events.next({ type: 'poll', events: evs, complete: false });
    }
    this.move(this.listNow());
  }

  national(): CNat {
    return countNat(this.shown(), this.registered.n, this.leadN, this.got.total());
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
    const govs = this.got.state();
    if (govs.some((g) => !this.got.lastRegion.has(g.apiId))) return pace.MIN_BEAT;
    return Math.min(
      this.clock.countEvery('fast'),
      pace.spreadBeat(this.clock.countEvery('slow'), govs.length || 1),
    );
  }
  private regionEvery(id: number, focused = false): number {
    const speed = pace.regionSpeed(this.got.lastRegion.get(id));
    return this.clock.countEvery(focused || speed === 'final' ? speed : 'slow');
  }
  private listEvery(id: number): number {
    return this.clock.countEvery(
      pace.wilayatSpeed(this.got.rows.get('w' + id) ?? this.got.rows.get('r' + id)),
    );
  }

  private move(read: Read | null): void {
    if (!read || !this._ready() || !this.poll.running) return;
    this.run([read], this.moves.signal).catch(() => undefined);
  }

  private async pull(signal: AbortSignal): Promise<void> {
    this.registered.ask(signal);
    const now = this.clock.now(),
      fid = this.focusGov !== null && /^\d+$/.test(this.focusGov) ? Number(this.focusGov) : null,
      other = this.got
        .state()
        .filter(
          (g) => g.apiId !== fid && this.reads.due('r' + g.apiId, this.regionEvery(g.apiId), now),
        )
        .sort((a, b) => this.reads.at('r' + a.apiId) - this.reads.at('r' + b.apiId))[0],
      due = [
        this.reads.due('o', this.clock.countEvery(pace.overallSpeed(this.got.lastOverall)), now)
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
      turn = this.reads.turn(),
      answers = await Promise.allSettled(
        reads.map((r) => this.reads.ask(r.key, now, () => r.get(signal), signal)),
      );
    if (signal.aborted) return;
    const evs: CountEvent[] = [],
      first = !this._ready();
    let ok = 0;
    answers.forEach((a, i) => {
      const r = reads[i]!;
      if (a.status === 'rejected') {
        log.warn(r.fail, a.reason);
        return this.age.missed(r.key);
      }
      ok++;
      this.age.answered(r.key, this.clock.now());
      if (r.key[0] === 'w' && [...this.holds].some((h) => h())) return this.reads.again(r.key);
      r.apply(a.value, evs, turn);
    });
    for (const r of reads)
      if (r.key[0] === 'w' && this.reads.at(r.key) > -Infinity)
        this.collect(evs, this.got.letGo(+r.key.slice(1)));
    this.look();
    this.issues.report(this.got.issues());
    if (!ok) throw new Error(reads.map((r) => r.key).join(',') + ': no answer');
    if (first && !this.got.lastOverall) return;
    this._updatedAt.set(this.clock.now());
    this.fresh.arm();
    const was = this._done();
    if (!was && countComplete(this.got.state())) this._done.set(true);
    if (first) {
      this._ready.set(true);
      this.events.next({ type: 'ready' });
    } else this.events.next({ type: 'poll', events: evs, complete: !was && this._done() });
    this.focus(this.focusGov);
    this.move(this.listNow());
  }

  private look(): void {
    const g = this.focusGov ? this.got.state().find((x) => x.id === this.focusGov) : undefined,
      overall = this.clock.countEvery(pace.overallSpeed(this.got.lastOverall)),
      every = g ? this.regionEvery(g.apiId, true) : overall,
      list = g && this.alone && this.need !== null ? 'w' + this.need : null;
    this.age.look(g ? 'r' + g.apiId : 'o', list, STALE_POLLS * every, this.clock.now());
  }

  private overallRead(): Read {
    return {
      key: 'o',
      fail: 'counting/overall failed',
      get: (signal) => this.api.get(endpoints.countOverall, { signal }),
      apply: (a) => this.got.overall(a as CountOverallResp),
    };
  }
  private regionRead(id: number, focused = false): Read | null {
    const key = 'r' + id,
      wils = this.got.state().find((g) => g.apiId === id)?.wil ?? [];
    if (wils.some((w) => this.reads.busy('w' + w.id))) return null;
    if (!this.reads.due(key, this.regionEvery(id, focused), this.clock.now())) return null;
    return {
      key,
      fail: 'counting/region failed',
      get: (signal) => this.api.get(endpoints.countRegion(id), { signal }),
      apply: (a, evs, turn) => {
        const firstRead = !this.got.lastRegion.has(id),
          step = this.got.region(id, a as CountRegionResp, turn),
          govs = this.got.state();
        if (govs.every((g) => this.got.lastRegion.has(g.apiId))) this._in.set(true);
        const w = 'w' + this.need;
        if (step.wanted.includes(this.need!) && this.reads.at(w) < this.reads.at(key))
          this.reads.again(w);
        const told = !firstRead || govs.find((g) => g.apiId === id)?.id === this.focusGov;
        if (told) this.collect(evs, step.events);
      },
    };
  }
  private listRead(id: number): Read | null {
    const key = 'w' + id;
    if (!this.got.index().wil(id) || !this.reads.due(key, this.listEvery(id), this.clock.now()))
      return null;
    return {
      key,
      fail: 'counting/wilayat failed',
      get: (signal) => this.api.get(endpoints.countWilayat(id), { signal }),
      apply: (a, evs, turn) => {
        const found = this.got.list(id, a as CWilRow, turn);
        if (!found) return;
        const w = this.got.index().wil(id);
        if (w) this.history.record(w, this.clock.now());
        this.collect(evs, found);
      },
    };
  }

  private collect(evs: CountEvent[], found: CountEvent[]): void {
    found.forEach((e) => {
      if (e.type === 'lead') this.leadN++;
      evs.push(e);
    });
  }
}
