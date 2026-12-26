import {
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { LangState } from '../core/i18n/lang.state';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { Poll, PollScheduler } from '../core/poll/poll-scheduler';
import { clockStr } from '../domain/format';
import { regionName, regionWils } from '../domain/places/places';
import { checkWinners } from '../domain/validate/winners-answers';
import {
  allAnnounced,
  announcedOf,
  regionOf,
  relabelWinners,
  winnersOf,
  WRegion,
} from '../domain/winners/winners';
import { IssueLog } from './issue-log';

const STALE_POLLS = 2;

export type WinnersLoad = 'idle' | 'wait' | 'loading' | 'ready' | 'failed';

interface Entry {
  answer: WRegion;
  at: number;
}

@Injectable({ providedIn: 'root' })
export class WinnersStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly polls = inject(PollScheduler);
  private readonly issueLog = new IssueLog('winners');

  private readonly _region = signal<number | null>(null);
  private readonly cache = signal<ReadonlyMap<number, Entry>>(new Map());
  private readonly fails = signal(0);
  private poll: Poll | null = null;
  private last: WRegion | null = null;

  readonly region = this._region.asReadonly();
  readonly data = computed<WRegion | null>(() => {
    const id = this._region();
    if (id === null) return (this.last = null);
    const read = new Map((this.cache().get(id)?.answer.wils ?? []).map((w) => [w.id, w]));
    const prev = this.last?.id === id ? this.last : null;
    return (this.last = regionOf(id, regionName(id), regionWils(id), read, prev));
  });
  readonly announced = computed(() => announcedOf(this.data()));
  readonly summaries = computed(() => {
    const out = new Map<number, { done: number; all: number }>();
    for (const [gov, e] of this.cache()) {
      const ann = new Set(e.answer.wils.filter((w) => w.published).map((w) => w.id)),
        wils = regionWils(gov);
      if (wils.length)
        out.set(gov, { done: wils.filter((w) => ann.has(w.id)).length, all: wils.length });
    }
    return out;
  });
  readonly done = computed(() => allAnnounced(this.data()));
  readonly load = computed<WinnersLoad>(() => {
    const id = this._region();
    if (id === null) return 'idle';
    if (!this.clock.counting()) return this.clock.unknown() ? 'loading' : 'wait';
    if (this.cache().has(id)) return 'ready';
    return this.fails() ? 'failed' : 'loading';
  });
  readonly updatedAt = computed(() => {
    const id = this._region(),
      e = id === null ? undefined : this.cache().get(id);
    return e ? clockStr(e.at) : null;
  });
  readonly stale = computed(() => {
    const id = this._region();
    return id !== null && this.cache().has(id) && this.fails() >= STALE_POLLS;
  });

  constructor() {
    inject(LangState).follow(() => this.relabel());
    effect(() => {
      if (this.clock.counting()) untracked(() => this.restart());
    });
    const doc = inject(DOCUMENT),
      seen = () => {
        if (doc.visibilityState === 'hidden' || !this.poll?.running) return;
        this.woke = true;
        this.poll.refresh();
      };
    doc.addEventListener('visibilitychange', seen);
    inject(DestroyRef).onDestroy(() => {
      doc.removeEventListener('visibilitychange', seen);
      this.stop();
    });
  }

  private woke = false;
  private by: object | null = null;
  watch(id: number | null, by: object | null = null): void {
    if (id === null && by !== this.by) return;
    this.by = id === null ? null : by;
    if (id === this._region()) return;
    this._region.set(id);
    this.restart();
  }

  relabel(): void {
    const m = this.cache();
    if (![...m.values()].some((e) => relabelWinners(e.answer) !== e.answer)) return;
    this.cache.set(
      new Map([...m].map(([id, e]) => [id, { ...e, answer: relabelWinners(e.answer) }])),
    );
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

  private final(gov: number): boolean {
    const e = this.cache().get(gov),
      wils = regionWils(gov);
    if (!e || !wils.length) return false;
    const ann = new Set(e.answer.wils.filter((w) => w.published).map((w) => w.id));
    return wils.every((w) => ann.has(w.id));
  }

  private restart(): void {
    this.stop();
    this.fails.set(0);
    const gov = this._region();
    if (gov !== null && this.clock.counting()) this.poll = this.pollGov(gov);
  }
  private every(gov: number): number {
    return this.clock.countEvery(this.final(gov) ? 'final' : 'slow');
  }

  private pollGov(gov: number): Poll {
    const poll = this.polls.create({
      every: () => {
        const e = this.cache().get(gov),
          every = this.every(gov),
          left = e ? every - (this.clock.now() - e.at) : 0;
        return left > 0 ? Math.max(1000, left) : every;
      },
      run: async (signal) => {
        const e = this.cache().get(gov);
        const pace = this.woke ? this.clock.countEvery('fast') : this.every(gov);
        this.woke = false;
        if (e && this.clock.now() - e.at < pace) return;
        try {
          await this.fetch(gov, signal);
          if (this._region() === gov) this.fails.set(0);
        } catch (err) {
          if (signal.aborted) return;
          if (this._region() === gov) this.fails.update((n) => n + 1);
          throw err;
        }
      },
      while: () => this._region() === gov,
    });
    poll.start();
    return poll;
  }

  private async fetch(gov: number, signal: AbortSignal): Promise<void> {
    try {
      const r = await this.api.get(endpoints.winners(gov, 0), { signal });
      if (signal.aborted) return;
      const { value, issues } = checkWinners(gov, r);
      this.issueLog.report(issues);
      const answer = winnersOf(value, this.cache().get(gov)?.answer ?? null);
      this.cache.update((m) => new Map(m).set(gov, { answer, at: this.clock.now() }));
    } catch (e) {
      if (signal.aborted) return;
      log.warn('result/winner failed', gov, e);
      throw e;
    }
  }
}
