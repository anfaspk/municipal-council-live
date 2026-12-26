import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { LangState } from '../core/i18n/lang.state';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { clockStr } from '../domain/format';
import {
  interimOf,
  InterimPhase,
  interimPhase,
  InterimStage,
  interimStage,
  IWil,
  relabelInterim,
} from '../domain/interim/interim';
import { Issue } from '../domain/stats/check';
import { checkInterimWilayat } from '../domain/validate/answers';
import { IssueLog } from './issue-log';
import { Leaving } from './leaving';
import { TurnoutStore } from './turnout.store';

const RETRY = 30 * 1000;
const SERVER_KEEP = 5 * 1000;
const NO_RETRY = /No Active IntermediateResult$|HTTP 404$/;

@Injectable({ providedIn: 'root' })
export class InterimStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly stats = inject(TurnoutStore);
  private readonly issueLog = new IssueLog('intermediate');
  private readonly issues = new Map<number, Issue[]>();

  private readonly owners = signal<ReadonlySet<object>>(new Set());
  private readonly leaving = new Leaving<object>();
  private readonly watching = computed(() => this.owners().size > 0);
  private readonly now = signal(0);
  private readonly _results = signal<ReadonlyMap<number, IWil>>(new Map());
  readonly results = this._results.asReadonly();

  readonly phase = computed<InterimPhase>(() => {
    const c = this.clock;
    if (!this.watching() || c.phase() !== 'live' || c.closed() || c.counting()) return 'off';
    return interimPhase(c.interimFrom(), c.interimTo(), this.now());
  });
  readonly stage = computed<InterimStage>(() => {
    const c = this.clock;
    if (!this.watching()) return 'none';
    return interimStage(c.interimFrom(), c.interimTo(), this.now(), c.closed() || c.counting());
  });
  private readonly _failed = signal<ReadonlySet<number>>(new Set());
  readonly failed = this._failed.asReadonly();
  readonly left = computed(() => {
    const p = this.phase(),
      at = p === 'soon' ? this.clock.interimFrom() : p === 'open' ? this.clock.interimTo() : null;
    return at === null ? null : Math.max(0, at - this.now());
  });
  readonly fromAt = computed(() => this.at(this.clock.interimFrom()));
  readonly toAt = computed(() => this.at(this.clock.interimTo()));

  private timer?: ReturnType<typeof setTimeout>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private window: number | null = null;
  private until: number | null = null;
  private ctrl: AbortController | null = null;
  private readonly busy = new Set<number>();
  private wanted: number | null = null;
  private changedAt = -Infinity;
  private seen: string | null = null;

  constructor() {
    inject(LangState).follow(() => this.relabel());
    effect(() => {
      const key = this.clock.interimFrom() + '/' + this.clock.interimTo();
      if (this.seen !== null && key !== this.seen) this.changedAt = performance.now();
      this.seen = key;
    });
    effect(() => {
      const open = this.phase() === 'open';
      untracked(() =>
        open ? this.enter() : this.watching() && this.ended() ? this.drop() : this.pause(),
      );
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.drop();
    });
  }

  watch(owner: object, on: boolean): void {
    if (on) this.leaving.stay(owner);
    else if (this.owners().has(owner)) return this.leaving.go(owner, () => this.set(owner, false));
    this.set(owner, on);
  }
  private set(owner: object, on: boolean): void {
    if (on === this.owners().has(owner)) return;
    const was = this.watching(),
      next = new Set(this.owners());
    if (on) next.add(owner);
    else next.delete(owner);
    this.owners.set(next);
    if (was === this.watching()) return;
    clearTimeout(this.timer);
    if (!was) this.tick();
  }

  relabel(): void {
    this._results.update(relabelInterim);
  }

  want(id: number): void {
    if (this.phase() !== 'open') return;
    this.enter();
    this.wanted = id;
    if (this._results().has(id) || this.busy.has(id)) return;
    clearTimeout(this.retryTimer);
    const wait = this.changedAt + SERVER_KEEP - performance.now();
    if (wait > 0) {
      this.retryTimer = setTimeout(() => this.wanted === id && this.want(id), wait);
      return;
    }
    this.ctrl ??= new AbortController();
    this.busy.add(id);
    this.fail(id, false);
    void this.fetch(id, this.ctrl);
  }

  private at(ms: number | null): string | null {
    return ms === null ? null : clockStr(ms);
  }

  private tick(): void {
    if (!this.watching()) return;
    this.now.set(this.clock.now());
    const l = this.left(),
      r = l === null ? 0 : l % 1000;
    this.timer = setTimeout(() => this.tick(), (r === 0 ? 1000 : r) + 5);
  }

  private enter(): void {
    const from = this.clock.interimFrom();
    this.until = this.clock.interimTo() ?? this.until;
    if (from === this.window) return;
    this.drop();
    this.window = from;
    this.until = this.clock.interimTo();
  }
  private ended(): boolean {
    const c = this.clock;
    return c.closed() || c.counting() || this.until === null || c.now() >= this.until;
  }

  private async fetch(id: number, ctrl: AbortController): Promise<void> {
    try {
      const r = await this.api.get(endpoints.interimWilayat(id), { signal: ctrl.signal });
      if (ctrl !== this.ctrl) return;
      const { value, issues } = checkInterimWilayat(id, r);
      this.issues.set(id, issues);
      this.issueLog.report([...this.issues.values()].flat());
      const ar = this.stats
        .govs()
        .flatMap((g) => g.wils)
        .find((w) => w.id === id)?.ar;
      this._results.update((m) => new Map(m).set(id, interimOf(id, value, ar)));
    } catch (e) {
      if (ctrl !== this.ctrl || ctrl.signal.aborted) return;
      log.warn('intermediate/result failed', id, e);
      this.fail(id, true);
      clearTimeout(this.retryTimer);
      if (NO_RETRY.test(e instanceof Error ? e.message : '')) return;
      this.retryTimer = setTimeout(
        () => {
          if (this.wanted === id) this.want(id);
        },
        Math.max(RETRY, this.clock.detailEvery()),
      );
    } finally {
      if (ctrl === this.ctrl) this.busy.delete(id);
    }
  }

  private fail(id: number, on: boolean): void {
    if (this._failed().has(id) === on) return;
    this._failed.update((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  private pause(): void {
    this.ctrl?.abort();
    this.ctrl = null;
    this.busy.clear();
    this.wanted = null;
    clearTimeout(this.retryTimer);
  }
  private drop(): void {
    this.pause();
    this.window = null;
    this.issues.clear();
    if (this._failed().size) this._failed.set(new Set());
    if (this._results().size) this._results.set(new Map());
  }
}
