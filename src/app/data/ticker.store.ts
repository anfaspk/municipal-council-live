import { inject, Injectable, signal } from '@angular/core';
import { ServerClock } from '../core/clock/server-clock.service';
import { Gov } from '../domain/stats/stats';
import { TurnoutStore } from './turnout.store';

export interface TickGov {
  id: number;
  ar: string;
}
export type Tick =
  | { kind: 'counted'; at: number; gov: TickGov; votes: number }
  | { kind: 'passes'; at: number; gov: TickGov; p: number }
  | { kind: 'final'; at: number; turnout: number }
  | {
      kind: 'hour';
      at: number;
      from: number;
      win: 'now' | 'then' | 'level';
      y: number;
      o: number;
      n: number;
    };

const KEEP = 14;
const govOf = (g: Gov): TickGov => ({ id: g.apiId, ar: g.ar });

@Injectable({ providedIn: 'root' })
export class TickerStore {
  private readonly turnout = inject(TurnoutStore);
  private readonly clock = inject(ServerClock);
  private readonly _ticks = signal<Tick[]>([]);
  private readonly _latest = signal<Tick | null>(null);
  readonly ticks = this._ticks.asReadonly();
  readonly latest = this._latest.asReadonly();

  constructor() {
    this.seed();
    let rise: { gov: Gov; delta: number } | null = null;
    this.turnout.events.subscribe((e) => {
      const at = this.clock.now();
      if (e.type === 'change') {
        if (e.delta > 0 && (!rise || e.delta > rise.delta)) rise = { gov: e.gov, delta: e.delta };
      } else if (e.type === 'cross') {
        this.add({ kind: 'passes', at, gov: govOf(e.gov), p: e.p });
      } else if (e.type === 'pull') {
        if (rise) this.add({ kind: 'counted', at, gov: govOf(rise.gov), votes: rise.gov.voted });
        rise = null;
        this.keepFinal(at);
      } else if (e.type === 'complete') {
        this.add({ kind: 'final', at, turnout: this.turnout.turnout() });
      }
    });
  }

  private seed(): void {
    const at = this.clock.now();
    this._ticks.set(
      this.turnout
        .govs()
        .filter((g) => g.voted > 0)
        .sort((a, b) => b.voted - a.voted)
        .slice(0, 5)
        .map((g) => ({ kind: 'counted', at, gov: govOf(g), votes: g.voted })),
    );
  }

  private keepFinal(at: number): void {
    const turnout = this.turnout.turnout(),
      old = this._ticks().find((x) => x.kind === 'final');
    if (!old || old.turnout === turnout) return;
    const tick: Tick = { kind: 'final', at, turnout };
    this._ticks.update((a) => a.map((x) => (x === old ? tick : x)));
    if (this._latest() === old) this._latest.set(tick);
  }
  note(tick: Tick): void {
    this.add(tick);
  }
  private add(tick: Tick): void {
    this._ticks.update((a) => [tick, ...a].slice(0, KEEP));
    this._latest.set(tick);
  }
}
