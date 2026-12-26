import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import { ApiClient } from '../core/api/api-client';
import { LangState } from '../core/i18n/lang.state';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { PollScheduler } from '../core/poll/poll-scheduler';
import { clockStr } from '../domain/format';
import { checkStats, Issue } from '../domain/stats/check';
import { diffStats, reached, toldKey } from '../domain/stats/diff';
import { fillGovs, fillOverall, fillRegion } from '../domain/stats/fill';
import type { FocusAt } from '../domain/stats/focus-at';
import { indexGovs } from '../domain/stats/gov-index';
import { relabelGovs } from '../domain/stats/relabel';
import { stampOf } from '../domain/stats/stamp';
import {
  Base,
  BASE_UNREAD,
  baseOf,
  buildGovs,
  Gov,
  OverallResp,
  RegionResp,
  Village,
} from '../domain/stats/stats';
import { VillageDetail, WilayatDetail } from '../domain/stats/place';
import { nationalOf } from '../domain/stats/turnout';
import { checkOverall, checkRegion, checkRegions } from '../domain/validate/answers';
import { log } from '../core/log/log';
import { IssueLog } from './issue-log';
import { Leaving } from './leaving';
import { ManualRefresh } from './manual-refresh';
import type { OwnFigures } from './own-figures';
import { RegionLoad } from './region-load';
import { RegionNeeds, withIds, type RegionNeed } from './region-needs';
import { StaleClock } from './stale-clock';
import type { TurnoutEvent } from './turnout-events';
import { TurnoutFocus } from './turnout-focus';
import { TurnoutPlaces } from './turnout-places';

export type { TurnoutEvent, TurnoutEvents } from './turnout-events';

const OMAN_MS = 4 * 60 * 60 * 1000;
const STALE_POLLS = 3;
const READY_LEAD = 3000;
const WARM_MARGIN = 2000;

@Injectable({ providedIn: 'root' })
export class TurnoutStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);

  readonly year = computed(() => {
    const s = this.clock.votingStart();
    return s === null ? '' : String(new Date(s + OMAN_MS).getUTCFullYear());
  });
  every(): number {
    return this.clock.statsEvery();
  }
  readonly events = new Subject<TurnoutEvent>();

  private readonly _govs = signal<Gov[]>([]);
  private readonly _others = signal<Gov[]>([]);
  private readonly _base = signal<Base>({
    population: 0,
    registered: 0,
    regM: 0,
    regF: 0,
    unread: BASE_UNREAD,
  });
  private readonly _ready = signal(false);
  private readonly _updatedAt = signal(this.clock.now());
  private readonly fresh = new StaleClock(
    () => STALE_POLLS * this.every(),
    () => this.poll.running,
  );
  private shown: Gov[] = [];
  private readonly own = signal<OwnFigures | null>(null);
  private readonly labels = signal(0);
  readonly govs = computed(() => {
    this.labels();
    const govs = (this.shown = fillGovs(this._govs(), this.shown));
    return this.own()?.lay(govs) ?? govs;
  });
  readonly index = computed(() => indexGovs(this.govs()));
  readonly ranked = computed(() => this.index().ranked);
  readonly national = computed(() =>
    nationalOf(
      this._others().length ? [...this._govs(), ...this._others()] : this._govs(),
      this._base(),
    ),
  );
  readonly turnout = computed(() => this.national().turnout);
  readonly ready = this._ready.asReadonly();
  readonly done = this.clock.closed;
  readonly updatedAt = this._updatedAt.asReadonly();
  readonly stale = this.fresh.on;
  readonly staleAt = computed(() => (this.stale() ? clockStr(this._updatedAt()) : null));
  private readonly _lastVote = signal<string | null>(null);
  readonly lastVote = this._lastVote.asReadonly();

  readonly refresh = new ManualRefresh(() => this.poll);
  private readonly poll = inject(PollScheduler).create({
    every: () => this.every(),
    run: (signal) => this.refresh.run(signal, this.pull(signal)),
    spread: () => {
      const l = this.clock.left();
      return l !== null && l > READY_LEAD ? l - READY_LEAD : 0;
    },
  });
  readonly warm = computed(() => {
    const l = this.clock.left();
    return (
      this.clock.phase() === 'before' && l !== null && l <= this.every() + READY_LEAD + WARM_MARGIN
    );
  });
  private readonly now = () => this.clock.now();
  private readonly onWil = (wid: number, d: WilayatDetail) => this.focused.wilayat(wid, d);
  private readonly places = new TurnoutPlaces(this.api, this.events, this.onWil, this.now);
  private readonly focused = new TurnoutFocus(
    this.places,
    () => this.own(),
    () => this.govs(),
    (at) => {
      if (at) this.regionLoad.keep(() => false);
      if (this.poll.running && this._ready()) this.poll.refresh();
    },
  );
  private readonly told = new Set<string>();
  private readonly lastRegions = new Map<number, RegionResp>();
  private readonly regionAt = new Map<number, number>();
  private readonly issues = new IssueLog('statistics');
  private readonly needs = new RegionNeeds();
  private lastOverall: OverallResp | null = null;
  private readonly _read = signal<ReadonlySet<number>>(new Set());
  private readonly regionLoad = new RegionLoad();
  private readonly leaving = new Leaving<object>();

  constructor() {
    inject(LangState).follow(() => this.relabel());
    effect(() => {
      if (this.done()) untracked(() => this.events.next({ type: 'complete' }));
    });
  }

  start(): void {
    if (this.poll.running) return;
    this.fresh.arm();
    this.poll.start();
  }
  stop(): void {
    if (!this.poll.running) return;
    this.poll.stop();
    this.fresh.stop();
  }

  relabel(): void {
    this._govs.update(relabelGovs);
    this._others.update(relabelGovs);
    this.shown = relabelGovs(this.shown);
    this.own()?.relabel();
    this.labels.update((n) => n + 1);
  }

  needRegions(owner: object, ids: RegionNeed): void {
    this.leaving.stay(owner);
    const had = new Set(this.needs.wanted(this.listed()));
    this.needs.set(owner, ids);
    if (!this._ready() || this.focused.at) return;
    const fresh = this.needs.wanted(this.listed()).filter((id) => !had.has(id));
    if (fresh.length) this.loadRegions(fresh);
  }
  release(owner: object): void {
    this.leaving.go(owner, () => {
      if (!this.needs.delete(owner)) return;
      const keep = new Set(this.needs.wanted(this.listed()));
      this.regionLoad.keep((id) => keep.has(id));
    });
  }
  regionRead(apiId: number): boolean {
    return (
      this._read().has(apiId) || (this._ready() && !this._govs().some((g) => g.apiId === apiId))
    );
  }

  wilsKnown(apiId: number): boolean {
    const g = this._govs().find((x) => x.apiId === apiId);
    return g ? g.wils.length > 0 : this._ready();
  }

  gov(id: string): Gov | null {
    return this.index().get(id);
  }
  rankOf(id: string): number {
    return this.index().rankOf(id);
  }

  focus(at: FocusAt | null, own?: OwnFigures): void {
    if (own && !this.own()) this.own.set(own);
    this.focused.set(at);
  }

  watchWilayat(wid: number | null, once = false): void {
    this.places.watchWilayat(wid, once);
  }
  watchVillage(vid: number | null): void {
    this.places.watchVillage(vid);
  }
  villages(wid: number): Village[] | undefined {
    return this.places.villages(wid);
  }
  wilayat(wid: number): WilayatDetail | undefined {
    return this.places.wilayat(wid);
  }
  villageDetail(vid: number): VillageDetail | undefined {
    return this.places.villageDetail(vid);
  }

  placeAt(kind: 'wil' | 'vil', id: number): number | null {
    return this.places.at(kind, id);
  }

  wilayatAt(apiId: number): string | null {
    const at = this.regionAt.get(apiId);
    return at !== undefined && at < this._updatedAt() ? clockStr(at) : null;
  }

  private async pull(signal: AbortSignal): Promise<void> {
    if (this.focused.at) return this.pullFocus(this.focused.at, signal);
    const extra = this.places.beat();
    const want = this._ready() ? this.needs.wanted(this.listed()).length > 0 : this.needs.size > 0,
      [ov, rg] = await Promise.allSettled([
        this.api.get(endpoints.statsOverall, { signal }),
        want ? this.api.get(endpoints.statsRegions, { signal }) : null,
      ]);
    if (signal.aborted) return;
    const rc = rg.status === 'fulfilled' && rg.value ? checkRegions(rg.value) : null,
      regions = rc?.value ?? new Map<number, RegionResp>();
    if (rg.status === 'rejected') log.warn('statistics/region/all failed', rg.reason);
    if (ov.status === 'fulfilled') this.publish(ov.value, regions, want, rc?.issues ?? []);
    else log.warn('statistics/overall failed', ov.reason);
    await extra;
    if (ov.status === 'rejected') throw ov.reason;
  }

  private publish(
    raw: OverallResp,
    answered: Map<number, RegionResp>,
    asked: boolean,
    listIssues: Issue[],
  ): void {
    const prev = this._govs(),
      first = !this._ready(),
      before = this.turnout();
    this.own()?.clear();
    const ov = checkOverall(raw),
      o = fillOverall(ov.value, new Set(prev.map((g) => g.apiId)));
    this.lastOverall = raw;
    answered.forEach((r, id) => this.lastRegions.set(id, r));
    const checked = new Map([...this.lastRegions].map(([id, r]) => [id, checkRegion(id, r)]));
    const regions = new Map(
      [...answered.keys()].map((id) => [id, fillRegion(id, checked.get(id)!.value, prev)]),
    );
    const govs = buildGovs(o, regions, prev);
    this._govs.set(govs);
    if (ov.others.length || this._others().length)
      this._others.set(
        ov.others.length ? buildGovs({ ...o, hPSRL: ov.others }, new Map(), this._others()) : [],
      );
    this._base.set(baseOf(o, first ? undefined : this._base()));
    this._lastVote.update((was) => stampOf(raw.lV) ?? was);
    this._updatedAt.set(this.clock.now());
    answered.forEach((_, id) => this.regionAt.set(id, this._updatedAt()));
    if (asked)
      this._read.update((r) =>
        withIds(r, [...answered.keys(), ...this.needs.wanted(this.listed())]),
      );
    this.fresh.arm();
    this.issues.report([
      ...ov.issues,
      ...listIssues,
      ...[...checked.values()].flatMap((c) => c.issues),
      ...checkStats(
        { ...o, hPSRL: [...(o.hPSRL || []), ...ov.others] },
        new Map([...checked].map(([id, c]) => [id, c.value])),
      ),
    ]);
    const now = { govs, turnout: this.turnout() };
    if (first) {
      reached(now).forEach((k) => this.told.add(k));
      this._ready.set(true);
      return;
    }
    diffStats({ govs: prev, turnout: before }, now, this.told).forEach((e) => {
      const k = toldKey(e);
      if (k) this.told.add(k);
      this.events.next(e);
    });
  }

  private listed(): number[] {
    return this._govs().map((g) => g.apiId);
  }
  private loadRegions(ids: number[]): void {
    const from = this.clock.now(),
      asked = (ids: readonly number[]) => this._read.update((r) => withIds(r, ids));
    void this.regionLoad.run(
      ids,
      (signal) => this.api.get(endpoints.statsRegions, { signal }),
      (list, ids) => {
        const got = checkRegions(list).value,
          prev = this._govs(),
          now = this.clock.now();
        const fresh = ids.filter((id) => got.has(id) && (this.regionAt.get(id) ?? -1) < from);
        if (this.lastOverall && fresh.length) {
          const o = fillOverall(
              checkOverall(this.lastOverall).value,
              new Set(prev.map((g) => g.apiId)),
            ),
            rows = fresh.map(
              (id) => [id, fillRegion(id, checkRegion(id, got.get(id)!).value, prev)] as const,
            );
          this._govs.set(buildGovs(o, new Map(rows), prev));
          fresh.forEach((id) => {
            this.lastRegions.set(id, got.get(id)!);
            this.regionAt.set(id, now);
          });
        }
        asked(ids);
      },
      asked,
    );
  }

  private async pullFocus(at: FocusAt, signal: AbortSignal): Promise<void> {
    const ok = await this.focused.read(at, signal);
    if (signal.aborted) return;
    if (!ok) throw new Error("statistics: the page's place did not answer");
    this._updatedAt.set(this.clock.now());
    this.fresh.arm();
  }
}
