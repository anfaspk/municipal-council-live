import { pctOf } from '../../domain/format';
import { catchAllRank, isCatchAll, Voters, VtList, VtType } from '../../domain/voters/voters';
import { axisOf, hourCols, pickSex, VtSex, VtTypesView } from '../../domain/voters/voters-view';

export const colorOf = (id: number): string =>
  'var(--vc-' + (id >= 0 && id <= 6 ? id : ((((id - 1) % 6) + 6) % 6) + 1) + ')';

export const shareOf = (part: number | null, whole: number | null): string =>
  part === null || !whole ? '—' : pctOf(part, whole);

export interface VcGroup {
  type: VtType;
  x: number | null;
  m: number | null;
  f: number | null;
  k: number;
  part: number | null;
  rank: number;
}
export interface VcCategory {
  groups: readonly VcGroup[];
  total: number | null;
}
export function categoryOf(view: VtTypesView, order?: readonly VtType[]): VcCategory {
  const t = view.total;
  const groups = view.rows.map((r, i): VcGroup => ({
    type: r.type,
    x: r.x,
    m: r.m,
    f: r.f,
    k: r.k,
    part: r.x === null || !t ? null : r.x / t,
    rank: i + 1,
  }));
  if (order) {
    const at = (g: VcGroup) => order.findIndex((x) => x.id === g.type.id);
    groups.sort((a, b) => catchAllRank(a.type) - catchAllRank(b.type) || at(a) - at(b));
  }
  return { total: t, groups };
}
export const byRank = (c: VcCategory): VcGroup[] => [...c.groups].sort((a, b) => a.rank - b.rank);
export const largestOf = (c: VcCategory): VcGroup | null =>
  byRank(c).find((g) => (g.x ?? 0) > 0) ?? null;
export function focusOf(c: VcCategory, id: number | null): VcGroup | null {
  return c.groups.find((g) => g.type.id === id) ?? largestOf(c) ?? c.groups[0] ?? null;
}
export function smallestOf(c: VcCategory): VcGroup | null {
  const real = byRank(c).filter((g) => !isCatchAll(g.type) && (g.x ?? 0) > 0);
  return real.length > 1 ? real.at(-1)! : null;
}

export interface VcGap {
  other: VcGroup;
  n: number;
  lead: 'ahead' | 'behind' | 'level';
}
export function gapOf(c: VcCategory, id: number): VcGap | null {
  const ranked = byRank(c),
    i = ranked.findIndex((x) => x.type.id === id),
    g = ranked[i],
    other = ranked[i === 0 ? 1 : i - 1];
  if (!g || !other || g.x === null || other.x === null) return null;
  const n = g.x - other.x;
  return { other, n: Math.abs(n), lead: n > 0 ? 'ahead' : n < 0 ? 'behind' : 'level' };
}
export const perTen = (part: number): number => Math.round(part * 10);

export interface VcSlice {
  id: number;
  a: number;
  l: number;
}
export function sliceAt(slices: readonly VcSlice[], x: number, y: number): number | null {
  const d = Math.hypot(x, y) * 120;
  if (d < 34 || d > 64) return null;
  const at = ((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1) * 100;
  let hit: number | null = null;
  for (const s of slices) if (at >= s.a) hit = s.id;
  return hit;
}
export function slicesOf(c: VcCategory): VcSlice[] {
  const voted = c.groups.filter((g) => (g.x ?? 0) > 0),
    sum = voted.reduce((t, g) => t + g.x!, 0);
  let at = 0;
  return voted.map((g) => {
    const l = sum ? (g.x! / sum) * 100 : 0,
      out = { id: g.type.id, a: at, l };
    at += l;
    return out;
  });
}

export interface VcSexRow {
  type: VtType;
  m: number | null;
  f: number | null;
  mPart: number | null;
}
export function sexRows(c: VcCategory): VcSexRow[] {
  return c.groups.map((g) => ({
    type: g.type,
    m: g.m,
    f: g.f,
    mPart: g.m === null || g.f === null || !(g.m + g.f) ? null : g.m / (g.m + g.f),
  }));
}

export interface VcLatest {
  h: number;
  n: number;
  avg: number;
}
export function latestOf(v: Voters, sex: VtSex): VcLatest | null {
  const last = v.hours.at(-1),
    hours = axisOf(v).length;
  if (!last || !hours) return null;
  const sum = v.hours.reduce((t, h) => t + (pickSex(h.c, sex) ?? 0), 0);
  return { h: last.h, n: pickSex(last.c, sex) ?? 0, avg: Math.round(sum / hours) };
}
export function mostWomenOf(c: VcCategory): { group: VcGroup; part: number } | null {
  let best: { group: VcGroup; part: number } | null = null;
  for (const g of c.groups) {
    if (isCatchAll(g.type) || g.m === null || g.f === null || !(g.m + g.f)) continue;
    const part = g.f / (g.m + g.f);
    if (!best || part > best.part) best = { group: g, part };
  }
  return best;
}

export function hoursOf(v: Voters, list: VtList, sex: VtSex, id: number): number[] {
  const j = v[list].findIndex((t) => t.id === id);
  return j < 0 ? axisOf(v).map(() => 0) : hourCols(v, list, sex, false).map((c) => c.parts[j]!);
}
export interface VcColumn {
  h: number;
  n: number;
  k: number;
  peak: boolean;
  label: boolean;
}
export function columnsOf(hours: readonly number[], vals: readonly number[]): VcColumn[] {
  const max = Math.max(0, ...vals),
    top = max ? vals.indexOf(max) : -1,
    step = hours.length > 12 ? 2 : 1;
  return hours.map((h, i) => ({
    h,
    n: vals[i] ?? 0,
    k: max ? (vals[i] ?? 0) / max : 0,
    peak: i === top,
    label: i % step === 0,
  }));
}
