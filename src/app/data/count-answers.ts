import { computed, signal } from '@angular/core';
import { checkCount, checkCountRows } from '../domain/count/check';
import {
  CFigs,
  CGov,
  CountOverallResp,
  CountRegionResp,
  CountRegionsResp,
  CWilRow,
  figsOf,
  SHOW_WINNERS,
} from '../domain/count/count';
import { indexCount } from '../domain/count/count-index';
import { CountEvent } from '../domain/count/diff';
import { reduceCount } from '../domain/count/reduce';
import { overallOf } from '../domain/count/regions';
import { detailStep, regionStep } from '../domain/count/steps';
import { Issue } from '../domain/stats/check';
import { num } from '../domain/stats/stats';
import {
  checkCountOverall,
  checkCountRegion,
  checkCountRegions,
  checkCountWilayat,
} from '../domain/validate/answers';
import { CountReads } from './count-reads';

export class CountAnswers {
  readonly state = signal<CGov[]>([]);
  readonly index = computed(() => indexCount(this.state()));
  readonly total = signal<CFigs | null>(null);
  lastOverall: CountOverallResp | null = null;
  /** the items of the last counting/region/overall answer (its pace) */
  lastRegions: (CountRegionResp | null)[] | null = null;
  readonly lastRegion = new Map<number, CountRegionResp>();
  readonly rows = new Map<string, CWilRow>();
  private readonly fixed = new Map<string, Issue[]>();
  private readonly rowTurn = new Map<number, number>();
  private readonly listTurn = new Map<number, number>();

  constructor(
    private readonly reads: CountReads,
    private readonly open: () => number | null,
  ) {}

  issues(): Issue[] {
    return [
      ...[...this.fixed.values()].flat(),
      ...checkCountRows(this.rows.values()),
      ...checkCount(this.state()),
    ];
  }

  /* counting/region/overall: the governorates and their totals first (as counting/overall did), then every region's
     rows in one step; a row older than the open wilayat's own list is left for that list */
  regions(
    a: CountRegionsResp,
    turn: number,
  ): { events: CountEvent[]; wanted: number[]; missing: number[] } {
    const c = checkCountRegions(a),
      list = this.checked('R', c);
    this.overall(overallOf(list, c.missing));
    const regions = new Map<number, CountRegionResp>();
    list.forEach(({ r, i }) => {
      const all = this.checked('r' + r.i, checkCountRegion(r.i, i)),
        cIWL = (all.cIWL || []).filter((row) => !((this.listTurn.get(row?.w?.i) ?? 0) > turn));
      regions.set(r.i, { ...all, cIWL });
      this.lastRegion.set(r.i, i);
    });
    const step = regionStep(this.state(), regions, SHOW_WINNERS, (wid) => wid === this.open());
    this.lastRegions = [...list.map((e) => e.i), ...c.missing.map(() => null)];
    this.take(step.govs);
    regions.forEach(({ cIWL }) =>
      cIWL.forEach((row) => {
        if (!row?.w) return;
        this.rows.set('r' + row.w.i, row);
        this.rowTurn.set(row.w.i, turn);
      }),
    );
    return { ...step, missing: c.missing.map((r) => r.i) };
  }

  private overall(a: CountOverallResp): void {
    const overall = this.checked('o', checkCountOverall(a)),
      total = figsOf(overall);
    this.lastOverall = a;
    if (total && (overall.cIRL?.length || !this.state().length)) this.total.set(total);
    this.state.set(reduceCount(this.state(), { overall }));
  }

  list(id: number, a: CWilRow, turn: number): CountEvent[] | null {
    const key = 'w' + id,
      row = this.checked(key, checkCountWilayat(id, a)),
      asked = this.rowTurn.get(id) ?? 0,
      counted = this.index().wil(id)?.counted ?? 0;
    if (asked > turn || (asked === turn && (num(row.c?.t) ?? counted) < counted)) {
      this.reads.again(key);
      return null;
    }
    this.rows.set(key, row);
    if (!row.lCL?.length) return null;
    this.listTurn.set(id, turn);
    const step = detailStep(this.state(), new Map([[id, row]]));
    this.state.set(step.govs);
    return step.events;
  }

  letGo(id: number): CountEvent[] {
    const g = this.index().govOf(id),
      row = this.rows.get('r' + id);
    if (!g || !row || !this.index().wil(id)?.behind) return [];
    const region = { ...this.lastRegion.get(g.apiId)!, cIWL: [row] },
      step = regionStep(this.state(), new Map([[g.apiId, region]]));
    this.take(step.govs);
    return step.events;
  }

  private take(govs: CGov[]): void {
    const before = this.index();
    this.state.set(govs);
    for (const w of govs.flatMap((g) => g.wil))
      if (!w.detail && before.wil(w.id)?.detail) {
        if (w.id !== this.open()) this.reads.again('w' + w.id);
        this.rows.delete('w' + w.id);
      }
  }
  private checked<T>(key: string, c: { value: T; issues: Issue[] }): T {
    this.fixed.set(key, c.issues);
    return c.value;
  }
}
