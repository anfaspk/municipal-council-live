import { pctOf } from '../../domain/format';
import { Voters, VtList, VtType } from '../../domain/voters/voters';
import { axisOf, hourCols, VtSex, VtTypesView } from '../../domain/voters/voters-view';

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
export function categoryOf(view: VtTypesView): VcCategory {
  const t = view.total;
  return {
    total: t,
    groups: view.rows.map((r, i) => ({
      type: r.type,
      x: r.x,
      m: r.m,
      f: r.f,
      k: r.k,
      part: r.x === null || !t ? null : r.x / t,
      rank: i + 1,
    })),
  };
}
export function focusOf(c: VcCategory, id: number | null): VcGroup | null {
  return (
    c.groups.find((g) => g.type.id === id) ??
    c.groups.find((g) => (g.x ?? 0) > 0) ??
    c.groups[0] ??
    null
  );
}
export function smallestOf(c: VcCategory): VcGroup | null {
  const real = c.groups.filter((g) => g.type.id !== 0 && (g.x ?? 0) > 0);
  return real.length > 1 ? real.at(-1)! : null;
}

export interface VcSlice {
  id: number;
  a: number;
  l: number;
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
