import { computed, inject, Injectable, signal } from '@angular/core';
import { ApiClient } from '../../../core/api/api-client';
import { log } from '../../../core/log/log';
import { failureOf, type Failure } from './review-address';
import { chunksOf, idOf, type Row } from './review.model';
import { APPROVE_TIMEOUT, LIST_TIMEOUT, reviewApprove, reviewList } from './review.api';
import type { CandidateReview, Kind, VillageReview } from './review.types';

export type Load = 'idle' | 'loading' | 'ready' | 'failed';
export type Locked = 'invalid' | 'gone' | null;

export interface Outcome {
  kind: Kind;
  isActive: boolean;
  ok: boolean;
  message: string | null;
  requested: number;
  changed: number;
  unsent: number;
  failure: Failure | null;
}

class TabData<T extends Row> {
  readonly rows = signal<readonly T[] | null>(null);
  readonly load = signal<Load>('idle');
  readonly failure = signal<Failure | null>(null);
  readonly selected = signal<ReadonlySet<number>>(new Set());
  seq = 0;
}

@Injectable({ providedIn: 'root' })
export class ReviewStore {
  private readonly api = inject(ApiClient);
  private readonly keySig = signal<string | null>(null);
  private readonly lockedSig = signal<Locked>(null);
  readonly unlocked = computed(() => this.keySig() !== null);
  readonly locked = this.lockedSig.asReadonly();
  readonly busy = signal(false);
  readonly outcome = signal<Outcome | null>(null);
  readonly candidates = new TabData<CandidateReview>();
  readonly villages = new TabData<VillageReview>();

  tab(kind: Kind): TabData<Row> {
    return kind === 'candidates' ? this.candidates : this.villages;
  }

  unlock(key: string): void {
    const k = key.trim();
    if (!k) return;
    this.keySig.set(k);
    this.lockedSig.set(null);
    this.outcome.set(null);
    void this.load('candidates');
    void this.load('villages');
  }

  lock(why: Locked): void {
    this.keySig.set(null);
    this.lockedSig.set(why);
    this.busy.set(false);
    for (const t of [this.candidates, this.villages]) {
      t.seq++;
      t.rows.set(null);
      t.load.set('idle');
      t.failure.set(null);
      t.selected.set(new Set());
    }
  }

  async load(kind: Kind): Promise<void> {
    const key = this.keySig();
    if (key === null) return;
    const t = this.tab(kind),
      seq = ++t.seq;
    t.load.set('loading');
    try {
      const list = await this.api.get(reviewList(kind, key), { timeout: LIST_TIMEOUT });
      if (seq !== t.seq) return;
      if (!Array.isArray(list.list)) throw new Error('review list: no list');
      t.rows.set(list.list as Row[]);
      t.failure.set(null);
      t.load.set('ready');
      const ids = new Set(list.list.map(idOf));
      t.selected.update((s) => new Set([...s].filter((id) => ids.has(id))));
    } catch (e) {
      if (seq !== t.seq) return;
      const f = failureOf(e);
      log.warn('review list failed', kind, f.kind, f.status);
      if (this.gate(f)) return;
      t.failure.set(f);
      t.load.set('failed');
    }
  }

  private gate(f: Failure): boolean {
    if (f.kind !== 'key' && f.kind !== 'gone') return false;
    this.lock(f.kind === 'key' ? 'invalid' : 'gone');
    return true;
  }

  toggle(kind: Kind, id: number, on: boolean): void {
    this.tab(kind).selected.update((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }
  select(kind: Kind, ids: Iterable<number>): void {
    this.tab(kind).selected.update((s) => new Set([...s, ...ids]));
  }
  clear(kind: Kind): void {
    this.tab(kind).selected.set(new Set());
  }

  async approve(kind: Kind, ids: Iterable<number>, isActive: boolean): Promise<void> {
    const key = this.keySig();
    if (key === null || this.busy()) return;
    const calls = chunksOf(ids);
    if (!calls.length) return;
    this.busy.set(true);
    this.outcome.set(null);
    const out: Outcome = {
      kind,
      isActive,
      ok: true,
      message: null,
      requested: 0,
      changed: 0,
      unsent: 0,
      failure: null,
    };
    for (let i = 0; i < calls.length; i++) {
      const part = calls[i]!;
      try {
        const r = await this.api.get(reviewApprove(kind, key, { ids: part, isActive }), {
          timeout: APPROVE_TIMEOUT,
          onMessage: (m) => (out.message = m || null),
        });
        out.requested += r.requested;
        out.changed += r.changed;
      } catch (e) {
        const f = failureOf(e);
        log.warn('review approve failed', kind, f.kind, f.status);
        out.ok = false;
        out.failure = f;
        out.message = f.message;
        out.unsent = calls.slice(i + 1).reduce((n, c) => n + c.length, 0);
        if (this.gate(f)) return;
        break;
      }
    }
    this.clear(kind);
    this.outcome.set(out);
    await this.load(kind);
    this.busy.set(false);
  }
}
