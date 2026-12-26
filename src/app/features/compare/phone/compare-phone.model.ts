import type { CmpElection } from '../../../domain/compare/compare';
import { digits, fmt, pct } from '../../../domain/format';
import { lang } from '../../../domain/locale';
import type { DataTable } from '../compare-panels.model';
import type { ElView } from '../compare.model';
import { cmp } from '../compare-strings';

export const shortTerm = (e: Pick<CmpElection, 'code' | 'term'>): string =>
  (lang() === 'ar' && e.term.replace(/^الفترة\s+/, '')) || e.code;

export function termsTable(els: readonly CmpElection[], views: readonly ElView[]): DataTable {
  const part = (v: number | null) => (v === null ? '—' : pct(v));
  const row = (key: string, head: string, cell: (v: ElView) => string) => ({
    key,
    head: cmp(head),
    cells: views.map(cell),
  });
  const count = (i: number) => (v: ElView) => {
    const n = v.rows[i]?.count ?? null;
    return n === null ? '—' : fmt(n);
  };
  return {
    cols: [
      { text: cmp('cmpFigCol'), color: '' },
      ...els.map((e, i) => ({
        text: shortTerm(e) + ' ' + digits(e.year),
        color: views[i]?.color ?? '',
      })),
    ],
    rows: [
      row('turnout', 'cmpTurnout', (v) => part(v.turnout)),
      row('registered', 'cmpRegistered', count(0)),
      row('voted', 'cmpVoted', count(1)),
      row('not', 'cmpNotVoted', count(2)),
      row('men', 'cmpMenTurnout', (v) => part(v.men)),
      row('women', 'cmpWomenTurnout', (v) => part(v.women)),
      row('peak', 'cmpPeakRow', (v) => v.peak ?? '—'),
    ],
  };
}

export const cmpUrl = (base: string, gov: number | null, wil: number | null): string =>
  `${base}?screen=compare&region=${gov ?? 'all'}${wil === null ? '' : '&wil=' + wil}`;
