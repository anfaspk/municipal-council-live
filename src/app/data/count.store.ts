import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import { API_BASE } from '../core/api/api-base';
import { ApiClient } from '../core/api/api-client';
import { LangState } from '../core/i18n/lang.state';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { PollScheduler } from '../core/poll/poll-scheduler';
import { forgetDown, watchDown } from '../core/screen/error-page';
import { clockStr } from '../domain/format';
import { CGov, CNat, countNat, CountRegionsResp, CWil, CWilRow } from '../domain/count/count';
import { indexCount } from '../domain/count/count-index';
import { CountEvent, countComplete, publishedCount } from '../domain/count/diff';
import { fillCount } from '../domain/count/fill';
import { relabelCount } from '../domain/count/relabel';
import * as pace from '../domain/count/speed';
import { VoteHistory } from '../domain/count/leading';
import { log } from '../core/log/log';
import { CountAge } from './count-age';
import { CountAnswers } from './count-answers';
import { CountReads, Read } from './count-reads';
import { CountRegistered } from './count-registered';
import { IssueLog } from './issue-log';
import { Leaving } from './leaving';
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
  private readonly labels = signal(0);
  private readonly shown = computed(() => {
    this.labels();
    return (this.filled = fillCount(this.got.state(), this.filled, this._ready()));
  });
  private readonly shownIndex = computed(() => indexCount(this.shown()));
  private readonly _ready = signal(false);
  private readonly _done = signal(false);
  private readonly _in = signal(false);
  readonly regionsIn = this._in.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly done = this._done.asReadonly();
  readonly published = computed(() => this._ready() && publishedCount(this.shown()) > 0);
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
  private solo = false;
  private readonly issues = new IssueLog('counting');
  private readonly poll = inject(PollScheduler).create({
    every: () => this.every(),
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
  private readonly leaving = new Leaving<object>();

  get govs(): CGov[] {
    return this.shown();
  }
  /* one counting/region/overall read per its pace (cRS while anything moves), and the open wilayat's list on its own */
  every(): number {
    if (this.soloOn()) return this.listEvery(this.need!);
    return Math.min(this.allEvery(), this.need !== null ? this.listEvery(this.need) : Infinity);
  }
  start(owner: object, screen = false): void {
    this.leaving.stay(owner);
    this.owners.add(owner);
    if (screen) this.screens.add(owner);
    this.wanted.set(this.owners.size);
    this.screenN.set(this.screens.size);
    this.sync();
  }
  stop(owner: object): void {
    this.leaving.go(owner, () => this.leave(owner));
  }
  private leave(owner: object): void {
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
    inject(LangState).follow(() => this.relabel());
    effect(() => {
      this.wanted();
      this.clock.counting();
      untracked(() => this.sync());
    });
    effect((onCleanup) => {
      if (!this.screenN() || !this.clock.counting()) return;
      if (this._ready()) return forgetDown();
      onCleanup(watchDown(API_BASE + '/' + endpoints.countRegions.path));
    });
  }
  holdDetails(check: () => boolean): () => void {
    this.holds.add(check);
    return () => this.holds.delete(check);
  }
  relabel(): void {
    this.got.state.update(relabelCount);
    this.filled = relabelCount(this.filled);
    this.labels.update((n) => n + 1);
  }
  focus(gid: string | null): void {
    this.focusGov = gid;
    this.look();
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
  ahead(id: number): void {
    if (this.solo || id === this.need || [...this.holds].some((h) => h())) return;
    const r = this.listRead(id);
    if (r) this.move({ ...r, miss: () => this.reads.again(r.key) });
  }

  pause(on: boolean): void {
    if (this.solo === on) return;
    this.solo = on;
    if (!on) this.move(this.allRead());
  }
  private soloOn(): boolean {
    return this.solo && this.need !== null;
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

  private allEvery(): number {
    return this.clock.countEvery(pace.regionsSpeed(this.got.lastRegions));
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
    const due = [this.soloOn() ? null : this.allRead(), this.listNow()].filter(
      (r): r is Read => !!r,
    );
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
        r.miss?.();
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
    this.move(this.listNow());
  }

  private look(): void {
    const g = this.focusGov ? this.got.state().find((x) => x.id === this.focusGov) : undefined,
      list = g && this.alone && this.need !== null ? 'w' + this.need : null;
    this.age.look(g ? 'r' + g.apiId : 'o', list, STALE_POLLS * this.allEvery(), this.clock.now());
  }
  private aged(missing: number[] | null): void {
    const now = this.clock.now(),
      mark = (key: string, ok: boolean) =>
        ok ? this.age.answered(key, now) : this.age.missed(key);
    mark('o', !!missing && !missing.length);
    this.got.state().forEach((g) => mark('r' + g.apiId, !!missing && !missing.includes(g.apiId)));
  }

  private allRead(): Read | null {
    const key = 'R';
    if (!this.reads.due(key, this.allEvery() - pace.SLACK, this.clock.now())) return null;
    return {
      key,
      fail: 'counting/region/overall failed',
      get: (signal) => this.api.get(endpoints.countRegions, { signal }),
      miss: () => this.aged(null),
      apply: (a, evs, turn) => {
        const first = !this.got.lastRegions,
          step = this.got.regions(a as CountRegionsResp, turn);
        this.aged(step.missing);
        if (this.got.state().every((g) => this.got.lastRegion.has(g.apiId))) this._in.set(true);
        const w = 'w' + this.need;
        if (step.wanted.includes(this.need!) && this.reads.at(w) < this.reads.at(key))
          this.reads.again(w);
        if (!first) this.collect(evs, step.events);
      },
    };
  }
  private listRead(id: number): Read | null {
    const key = 'w' + id;
    if (
      !this.got.index().wil(id) ||
      !this.reads.due(key, this.listEvery(id) - pace.SLACK, this.clock.now())
    )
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
