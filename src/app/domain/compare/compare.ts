
export type CmpScope = 'overall' | 'region' | 'wilayat';
export type CmpCode = 'MC1' | 'MC2' | 'MC3' | 'MC4';
export const CMP_CODES: readonly CmpCode[] = ['MC1', 'MC2', 'MC3', 'MC4'];

export interface CmpRequest {
  scope: CmpScope;
  regionId?: number;
  wilayatId?: number;
  elections?: CmpCode[];
  hPSL?: boolean;
}

export interface CmpTinyResp {
  i?: unknown;
  n?: unknown;
}
export interface CmpRegResp {
  m?: unknown;
  f?: unknown;
  t?: unknown;
}
export type CmpVotedResp = Partial<Record<string, unknown>>;
export interface CmpHourResp extends CmpVotedResp {
  pH?: unknown;
}
export interface CmpUnitResp {
  r?: CmpTinyResp | CmpRegResp;
  w?: CmpTinyResp;
  vDA?: unknown;
  reg?: CmpRegResp;
  v?: CmpVotedResp;
  hPSL?: unknown;
}
export interface CmpElectionResp {
  e?: {
    i?: unknown;
    c?: unknown;
    n?: unknown;
    nE?: unknown;
    y?: unknown;
    d?: unknown;
    t?: unknown;
  };
  vDA?: unknown;
  r?: CmpRegResp;
  v?: CmpVotedResp;
  lV?: unknown;
  hPSL?: unknown;
  hPSRL?: unknown;
  hPSWL?: unknown;
}
export interface CmpResp {
  sc?: unknown;
  r?: CmpTinyResp;
  w?: CmpTinyResp;
  eL?: unknown;
}

export const AGE_BANDS = [21, 31, 41, 51, 61, 71] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export interface Split {
  t: number;
  m: number;
  f: number;
}
export interface Votes extends Split {
  ages: readonly Split[];
}
export interface CmpHour extends Split {
  h: number;
}
export interface CmpFigures {
  has: boolean;
  reg: Split;
  v: Votes;
  hours: readonly CmpHour[];
}
export interface CmpUnit extends CmpFigures {
  id: number;
  ar: string;
}
export interface CmpElection extends CmpFigures {
  id: number;
  code: CmpCode;
  ar: string;
  en: string;
  /* The term's Arabic name (`e.t`, «الفترة الأولى»); '' when not sent. */
  term: string;
  year: number;
  day: string;
  lastVote: string;
  units: readonly CmpUnit[];
}
export interface Place {
  id: number;
  ar: string;
}
export interface Comparison {
  scope: CmpScope;
  gov: Place | null;
  wil: Place | null;
  elections: readonly CmpElection[];
}

export function share(part: number, whole: number, has = true): number | null {
  return has && whole > 0 ? (part / whole) * 100 : null;
}
export const turnoutOf = (x: CmpFigures, who: keyof Split = 't'): number | null =>
  share(x.v[who], x.reg[who], x.has);
export const change = (a: number | null, b: number | null): number | null =>
  a === null || b === null ? null : b - a;
export const notVotedOf = (x: CmpFigures): number | null =>
  x.has ? Math.max(0, x.reg.t - x.v.t) : null;
export const percentChange = (a: number | null, b: number | null): number | null =>
  a === null || b === null || a <= 0 ? null : ((b - a) / a) * 100;
export const voteGrowth = (a: CmpFigures, b: CmpFigures): number | null =>
  percentChange(a.has ? a.v.t : null, b.has ? b.v.t : null);

export function hourAxis(lists: readonly (readonly CmpHour[])[]): number[] {
  const set = new Set<number>();
  for (const l of lists) for (const h of l) set.add(h.h);
  return [...set].sort((a, b) => a - b);
}
export function onAxis(hours: readonly CmpHour[], axis: readonly number[]): number[] {
  const by = new Map(hours.map((h) => [h.h, h.t]));
  return axis.map((h) => by.get(h) ?? 0);
}
export function curveOf(
  x: CmpFigures,
  axis: readonly number[],
  mode: 'cum' | 'hour',
): (number | null)[] {
  if (!x.has || !x.hours.length) return axis.map(() => null);
  const votes = onAxis(x.hours, axis),
    first = x.hours[0]!.h,
    last = x.hours[x.hours.length - 1]!.h;
  let run = 0;
  return axis.map((h, i) => {
    run += votes[i]!;
    if (h < first || h > last) return null;
    return mode === 'cum' ? share(run, x.reg.t) : share(votes[i]!, x.v.t);
  });
}
export function peakHour(x: CmpFigures): CmpHour | null {
  let best: CmpHour | null = null;
  for (const h of x.hours) if (!best || h.t > best.t) best = h;
  return x.has ? best : null;
}
export const agePart = (x: CmpFigures, i: number, who: keyof Split = 't'): number | null =>
  share(x.v.ages[i]?.[who] ?? 0, who === 't' ? x.v.t : x.v[who], x.has);

export interface UnitCell {
  code: CmpCode;
  turnout: number | null;
  votes: number | null;
  reg: number;
}
export interface UnitRow {
  id: number;
  ar: string;
  cells: readonly UnitCell[];
  delta: number | null;
  last: number | null;
}
export function unitRows(els: readonly CmpElection[]): UnitRow[] {
  const ids: number[] = [],
    names = new Map<number, string>();
  for (const e of els)
    for (const u of e.units)
      if (!names.has(u.id)) {
        ids.push(u.id);
        names.set(u.id, u.ar);
      }
  return ids.map((id) => {
    const cells = els.map((e): UnitCell => {
      const u = e.units.find((x) => x.id === id);
      return {
        code: e.code,
        turnout: u ? turnoutOf(u) : null,
        votes: u && u.has ? u.v.t : null,
        reg: u?.reg.t ?? 0,
      };
    });
    const known = cells.filter((c) => c.turnout !== null);
    return {
      id,
      ar: names.get(id)!,
      cells,
      delta: known.length > 1 ? change(known[0]!.turnout, known[known.length - 1]!.turnout) : null,
      last: cells[cells.length - 1]?.turnout ?? null,
    };
  });
}
export type UnitSort = 'order' | 'last' | 'delta';
export function sortRows(rows: readonly UnitRow[], by: UnitSort): UnitRow[] {
  if (by === 'order') return [...rows];
  const key = (r: UnitRow) => (by === 'last' ? r.last : r.delta);
  return [...rows].sort((a, b) => {
    const x = key(a),
      y = key(b);
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
    return y - x;
  });
}

export const LIVE_CODE: CmpCode = 'MC4';
export function liveGain(
  before: Comparison,
  after: Comparison,
  code: CmpCode = LIVE_CODE,
): number | null {
  const a = before.elections.find((e) => e.code === code),
    b = after.elections.find((e) => e.code === code);
  if (!a?.has || !b?.has) return null;
  const d = b.v.t - a.v.t;
  return d > 0 ? d : null;
}
