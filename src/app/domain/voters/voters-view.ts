import { catchAllRank, Voters, VtCount, VtHour, VtList, VtType } from './voters';

export type VtSex = 'all' | 'm' | 'f';
export type VtShow = 'count' | 'pct';
export type VtSort = 'api' | 'most';
export type VtHourMode = 'each' | 'cum' | 'mix';
export type VtStack = 'type' | 'sex';
export interface VtRange {
  from: number;
  to: number;
}
export interface VtFilters {
  sex: VtSex;
  by: VtList;
  show: VtShow;
  sort: VtSort;
  hours: VtRange | null;
  lit: number | null;
  hm: VtHourMode;
  stack: VtStack;
}
export const VT_DEFAULTS: VtFilters = {
  sex: 'all',
  by: 'work',
  show: 'count',
  sort: 'api',
  hours: null,
  lit: null,
  hm: 'each',
  stack: 'type',
};

export const pickSex = (c: VtCount, s: VtSex): number | null =>
  s === 'm' ? c.m : s === 'f' ? c.f : c.t;

const inRange = (h: number, r: VtRange | null): boolean => !r || (h >= r.from && h <= r.to);
function addCounts(list: readonly VtCount[]): VtCount {
  const sum = (k: keyof VtCount) =>
    list.some((c) => c[k] === null) ? null : list.reduce((a, c) => a + c[k]!, 0);
  return { t: sum('t'), m: sum('m'), f: sum('f') };
}
const hoursIn = (v: Voters, r: VtRange | null): VtHour[] => v.hours.filter((h) => inRange(h.h, r));

export function totalIn(v: Voters, r: VtRange | null): VtCount {
  return r ? addCounts(hoursIn(v, r).map((h) => h.c)) : v.total;
}

export interface VtRow {
  type: VtType;
  x: number | null;
  m: number | null;
  f: number | null;
  k: number;
}
export interface VtTypesView {
  rows: readonly VtRow[];
  total: number | null;
}
export function typesView(
  v: Voters,
  list: VtList,
  sex: VtSex,
  r: VtRange | null,
  sort: VtSort,
): VtTypesView {
  const types = v[list],
    hrs = r ? hoursIn(v, r) : null;
  const rows: VtRow[] = types.map((type, j) => {
    const c = hrs ? addCounts(hrs.map((h) => h[list][j]!)) : type.c;
    return { type, x: pickSex(c, sex), m: c.m, f: c.f, k: 0 };
  });
  if (sort === 'most')
    rows.sort((a, b) => catchAllRank(a.type) - catchAllRank(b.type) || (b.x ?? -1) - (a.x ?? -1));
  const max = Math.max(0, ...rows.map((x) => x.x ?? 0));
  for (const x of rows) x.k = max && x.x ? x.x / max : 0;
  return { rows, total: pickSex(totalIn(v, r), sex) };
}

export function axisOf(v: Voters): number[] {
  if (!v.hours.length) return [];
  const out: number[] = [];
  for (let h = v.hours[0]!.h; h <= v.hours.at(-1)!.h; h++) out.push(h);
  return out;
}

export interface VtHourCol {
  h: number;
  parts: readonly number[];
  sum: number;
}
export function hourCols(v: Voters, list: VtList, sex: VtSex, cum: boolean): VtHourCol[] {
  const by = new Map(v.hours.map((h) => [h.h, h])),
    n = v[list].length,
    run = new Array<number>(n).fill(0);
  return axisOf(v).map((h) => {
    const row = by.get(h);
    let parts = Array.from({ length: n }, (_, j) => (row ? (pickSex(row[list][j]!, sex) ?? 0) : 0));
    if (cum) parts = parts.map((x, j) => (run[j] = run[j]! + x));
    return { h, parts, sum: parts.reduce((a, x) => a + x, 0) };
  });
}

export interface VtHeatRow {
  type: VtType;
  cells: readonly { h: number; n: number; k: number }[];
  sum: number;
  top: number;
}
export function heatRows(v: Voters, list: VtList, sex: VtSex): VtHeatRow[] {
  const cols = hourCols(v, list, sex, false);
  return v[list].map((type, j) => {
    const ns = cols.map((c) => c.parts[j]!),
      max = Math.max(0, ...ns),
      sum = ns.reduce((a, x) => a + x, 0);
    return {
      type,
      cells: cols.map((c, i) => ({ h: c.h, n: ns[i]!, k: max ? ns[i]! / max : 0 })),
      sum,
      top: max ? ns.indexOf(max) : -1,
    };
  });
}

export interface VtKpis {
  total: number | null;
  all: number | null;
  m: number | null;
  f: number | null;
  work: VtRow | null;
  workTotal: number | null;
  edu: VtRow | null;
  eduTotal: number | null;
  peak: number | null;
}
export function kpisOf(v: Voters, sex: VtSex, r: VtRange | null): VtKpis {
  const c = totalIn(v, r),
    w = typesView(v, 'work', sex, r, 'most'),
    e = typesView(v, 'edu', sex, r, 'most');
  let peak: number | null = null,
    best = 0;
  for (const h of hoursIn(v, r)) {
    const n = pickSex(h.c, sex) ?? 0;
    if (n > best) [peak, best] = [h.h, n];
  }
  const top = (x: VtTypesView) => (x.rows[0]?.x ? x.rows[0] : null);
  return {
    total: pickSex(c, sex),
    all: c.t,
    m: c.m,
    f: c.f,
    work: top(w),
    workTotal: w.total,
    edu: top(e),
    eduTotal: e.total,
    peak,
  };
}

export function rangeOn(axis: readonly number[], r: VtRange | null): VtRange | null {
  if (!r || !axis.length) return null;
  const from = Math.max(r.from, axis[0]!),
    to = Math.min(r.to, axis.at(-1)!);
  return from <= to ? { from, to } : null;
}

export const SEX_M = -1;
export const SEX_F = -2;
export function stackCols(
  v: Voters,
  list: VtList,
  sex: VtSex,
  stack: VtStack,
  mode: VtHourMode,
): VtHourCol[] {
  if (stack === 'type') return mixOf(hourCols(v, list, sex, mode === 'cum'), mode);
  const by = new Map(v.hours.map((h) => [h.h, h])),
    run = [0, 0];
  const cols = axisOf(v).map((h) => {
    const c = by.get(h)?.c;
    let parts = [sex === 'f' ? 0 : (c?.m ?? 0), sex === 'm' ? 0 : (c?.f ?? 0)];
    if (mode === 'cum') parts = parts.map((x, j) => (run[j] = run[j]! + x));
    return { h, parts, sum: parts[0]! + parts[1]! };
  });
  return mixOf(cols, mode);
}
function mixOf(cols: VtHourCol[], mode: VtHourMode): VtHourCol[] {
  return mode !== 'mix'
    ? cols
    : cols.map((c) => ({ ...c, parts: c.parts.map((x) => (c.sum ? x / c.sum : 0)) }));
}

export interface VtProfileRow {
  type: VtType;
  m: number | null;
  f: number | null;
  mk: number | null;
  fk: number | null;
}
export interface VtProfile {
  rows: readonly VtProfileRow[];
  m: number | null;
  f: number | null;
}
export function profileOf(v: Voters, list: VtList, r: VtRange | null): VtProfile {
  const t = typesView(v, list, 'all', r, 'api'),
    all = totalIn(v, r),
    part = (x: number | null, whole: number | null) => (x === null || !whole ? null : x / whole);
  return {
    rows: t.rows.map((x) => ({
      type: x.type,
      m: x.m,
      f: x.f,
      mk: part(x.m, all.m),
      fk: part(x.f, all.f),
    })),
    m: all.m,
    f: all.f,
  };
}
