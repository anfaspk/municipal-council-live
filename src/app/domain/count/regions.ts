/* counting/region/overall (backend 2026-12-01): one answer for every governorate. Pure, no Angular.
   The governorates' totals are the same figures counting/overall sends (its cIRL), and the nation is their sum, so the
   one call also stands in for counting/overall. A figure missing in any entry, or a governorate without its item, leaves the sum unreadable (NaN → `num` null),
   so the last good national figure is kept. */
import { num, Ref } from '../stats/stats';
import { CCounts, CountOverallResp, CountRegionResp } from './count';

export interface CountRegionEntry {
  r: Ref;
  i: CountRegionResp;
}

const sum = (list: readonly CountRegionEntry[], k: 'v' | 'c'): CCounts => {
  const at = (e: CountRegionEntry, f: keyof CCounts) => num(e.i[k]?.[f]) ?? NaN;
  return {
    t: list.reduce((a, e) => a + at(e, 't'), 0),
    m: list.reduce((a, e) => a + at(e, 'm'), 0),
    f: list.reduce((a, e) => a + at(e, 'f'), 0),
  };
};

const UNREAD: CCounts = { t: NaN, m: NaN, f: NaN };

export function overallOf(
  list: readonly CountRegionEntry[],
  missing: readonly Ref[] = [],
): CountOverallResp {
  return {
    v: missing.length ? UNREAD : sum(list, 'v'),
    c: missing.length ? UNREAD : sum(list, 'c'),
    cIRL: [
      ...list.map((e) => ({ r: e.r, v: e.i.v, c: e.i.c })),
      ...missing.map((r) => ({ r }) as CountOverallResp['cIRL'][number]),
    ],
  };
}
