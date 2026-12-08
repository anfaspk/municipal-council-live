import { CmpCode, CmpElection, turnoutOf, UnitRow } from '../../domain/compare/compare';
import { digits, fmt, pct } from '../../domain/format';
import { cmp } from './compare-strings';
import { colorOf, labelOf } from './compare.model';

const show = (v: number | null): string => (v === null ? '—' : pct(v));
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export interface UnitBar {
  code: CmpCode;
  color: string;
  label: string;
  year: string;
  text: string;
  k: number;
  last: boolean;
}
export interface UnitCard {
  id: number;
  ar: string;
  turnout: number | null;
  sub: string;
  delta: number | null;
  bars: readonly UnitBar[];
}
export function unitCards(rows: readonly UnitRow[], els: readonly CmpElection[]): UnitCard[] {
  return rows.map((r) => {
    let at = -1;
    r.cells.forEach((c, i) => {
      if (c.turnout !== null) at = i;
    });
    const c = at < 0 ? null : r.cells[at]!,
      e = at < 0 ? null : els[at];
    return {
      id: r.id,
      ar: r.ar,
      turnout: c?.turnout ?? null,
      sub:
        c && e && c.votes !== null
          ? cmp('cmpUnitVoted', { y: digits(e.year), v: fmt(c.votes), r: fmt(c.reg) })
          : '',
      delta: r.delta,
      bars: r.cells.map((cell, i) => ({
        code: cell.code,
        color: colorOf(cell.code),
        label: els[i] ? labelOf(els[i]) : cell.code,
        year: els[i] ? digits(els[i].year) : '',
        text: show(cell.turnout),
        k: clamp01((cell.turnout ?? 0) / 100),
        last: i === at,
      })),
    };
  });
}
export interface UnitKpi {
  key: 'high' | 'low' | 'all';
  value: number | null;
  id: number | null;
  ar: string;
  label: string;
}
export function unitKpis(rows: readonly UnitRow[], els: readonly CmpElection[]): UnitKpi[] {
  let at = -1;
  els.forEach((_, i) => {
    if (rows.some((r) => r.cells[i]?.turnout !== null && r.cells[i]?.turnout !== undefined)) at = i;
  });
  const known = at < 0 ? [] : rows.filter((r) => r.cells[at]!.turnout !== null);
  const by = (pick: (a: number, b: number) => boolean): UnitRow | null =>
    known.reduce<UnitRow | null>(
      (best, r) => (!best || pick(r.cells[at]!.turnout!, best.cells[at]!.turnout!) ? r : best),
      null,
    );
  const high = by((a, b) => a > b),
    low = by((a, b) => a < b),
    e = at < 0 ? null : els[at]!;
  const label = e ? labelOf(e) : '';
  const of = (key: 'high' | 'low', r: UnitRow | null): UnitKpi => ({
    key,
    value: r ? r.cells[at]!.turnout : null,
    id: r?.id ?? null,
    ar: r?.ar ?? '',
    label,
  });
  return [
    of('high', high),
    of('low', low),
    { key: 'all', value: e ? turnoutOf(e) : null, id: null, ar: '', label },
  ];
}
