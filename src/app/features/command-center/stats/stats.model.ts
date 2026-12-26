import { ranksOf } from '../../../domain/rank';
import type { Age } from '../../../domain/stats/age';
import { everyHour } from '../../../domain/stats/hours';
import type { Hour } from '../../../domain/stats/stats';
import { turnout } from '../../../domain/stats/turnout';


export interface PlaceNow {
  t: number | null;
  reg: { t: number | null; m: number | null; f: number | null };
  voted: { t: number | null; m: number | null; f: number | null };
  pop: number | null;
  hours: readonly Hour[];
  ages: Age | null;
}

export type HoursLook = 'hour' | '3d' | 'sum';
export function hourRows(hours: readonly Hour[]): Hour[] {
  const by = new Map(hours.map((x) => [x.h, x]));
  return everyHour(hours).map(({ h, v }) => ({ h, v, m: by.get(h)?.m ?? 0, f: by.get(h)?.f ?? 0 }));
}
export function runningHours(rows: readonly Hour[]): Hour[] {
  let v = 0,
    m = 0,
    f = 0;
  return rows.map((x) => ({ h: x.h, v: (v += x.v), m: (m += x.m), f: (f += x.f) }));
}
export const peakHour = (rows: readonly Hour[]): Hour | null =>
  rows.reduce<Hour | null>((a, x) => (x.v > (a?.v ?? 0) ? x : a), null);

export interface PlaceRow {
  id: number;
  name: string;
  reg: number;
  voted: number;
  votedF: number;
}
export type ListBy = 'votes' | 'turnout' | 'women';
export const LIST_BYS: readonly ListBy[] = ['votes', 'turnout', 'women'];
export interface Listed extends PlaceRow {
  rank: number;
  t: number;
  women: number | null;
}
export function listed(rows: readonly PlaceRow[], by: ListBy): Listed[] {
  const all = rows.map((r) => ({
      ...r,
      t: turnout(r),
      women: r.voted > 0 ? (r.votedF / r.voted) * 100 : null,
    })),
    ranks = ranksOf(all, (r) =>
      by === 'votes' ? r.voted : by === 'turnout' ? r.t : (r.women ?? -1),
    );
  return all.map((r, i) => ({ ...r, rank: ranks[i]! })).sort((a, b) => a.rank - b.rank);
}

export function hourColor(i: number, n: number): string {
  const k = n > 1 ? (i / (n - 1)) * 2 : 0,
    [a, b, part] = k <= 1 ? [1, 2, k] : [2, 3, k - 1];
  return `color-mix(in oklab, var(--app-hour-${b}) ${Math.round(part * 100)}%, var(--app-hour-${a}))`;
}
export const towerColor = (gov: string, i: number, n: number): string =>
  `color-mix(in oklab, var(--gov-${gov}) ${Math.round(100 - (60 * i) / Math.max(1, n - 1))}%, var(--app-card))`;

export const partOf = (v: number | null, whole: number): number =>
  v === null || !(whole > 0) ? 0 : Math.min(1, v / whole);
