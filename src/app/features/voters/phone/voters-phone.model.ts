import { fmt, name, pct } from '../../../domain/format';
import { compareText } from '../../../domain/locale';
import type { Village } from '../../../domain/stats/stats';
import { turnout, yetOf } from '../../../domain/stats/turnout';
import type { VtCount } from '../../../domain/voters/voters';
import { votersQuery } from '../../../domain/voters/voters-url';
import type { VtFilters } from '../../../domain/voters/voters-view';
import type { VcPlace } from '../vc-place.component';
import { shareOf } from '../voters.model';

export interface VcSide {
  n: number | null;
  share: string;
  k: number;
}
export interface VcTotals {
  voted: string;
  registered: string;
  turnout: string;
  not: string;
  notShare: string;
  m: VcSide;
  f: VcSide;
}
export function totalsOf(c: VtCount, registered: number | null): VcTotals {
  const v = c.t,
    both = c.m === null || c.f === null ? null : c.m + c.f,
    side = (n: number | null): VcSide => ({
      n,
      share: shareOf(n, both),
      k: n === null || !both ? 0 : n / both,
    });
  const known = v !== null && registered !== null ? { voted: v, reg: registered } : null,
    not = known && yetOf(known.reg, known.voted);
  return {
    voted: v === null ? '—' : fmt(v),
    registered: registered === null ? '—' : fmt(registered),
    turnout: known ? pct(turnout(known)) : '—',
    not: not === null ? '—' : fmt(not),
    notShare: known ? shareOf(not, known.reg) : '—',
    m: side(c.m),
    f: side(c.f),
  };
}

export const langOf = (s: string): 'ar' | null => (/[\u0600-\u06FF]/.test(s) ? 'ar' : null);

export const villagesByName = (list: readonly Village[]): Village[] =>
  [...list].sort((a, b) => compareText(name(a), name(b)));

export function votersUrl(base: string, p: VcPlace, f: VtFilters): string {
  const q = new URLSearchParams({ screen: 'voters', region: String(p.gov ?? 'all') });
  if (p.wil !== null) q.set('wil', String(p.wil));
  for (const [k, v] of Object.entries(votersQuery(f, p.vil))) q.set(k, v);
  return base + '?' + q;
}
