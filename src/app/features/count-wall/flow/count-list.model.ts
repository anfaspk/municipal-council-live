import { type CGov, countGov, type CSt, type CWil } from '../../../domain/count/count';
import { resultOf } from '../../../domain/count/result';
import { fmt, name, pctOf } from '../../../domain/format';
import { lang } from '../../../domain/locale';
import { litTicks } from '../../../shared/ui/phone/turnout.model';
import { placeStatus, tieState, type TieState } from './count-flow.model';

export const FILTERS = ['all', 'count', 'tie', 'await', 'done'] as const;
export type ListFilter = (typeof FILTERS)[number];
export const SORTS = ['order', 'ballots', 'progress', 'name'] as const;
export type ListSort = (typeof SORTS)[number];
export const FILTER_OF = {
  count: 'count',
  await: 'await',
  pend: 'done',
  decl: 'done',
} as const satisfies Record<CSt, ListFilter>;

export interface CountItem {
  id: string;
  name: string;
  st: CSt;
  unread: boolean;
  rank: number;
  n: number;
  k: number;
  p: string;
  counted: string;
  cast: string;
  open: boolean;
  dots: readonly CSt[] | null;
  tie: TieState;
  published: boolean;
  ready: boolean;
  seats: number;
}

interface Figures {
  counted: number;
  cast: number;
}
const figures = (f: Figures, known: boolean) => ({
  n: known ? f.counted : 0,
  k: known && f.cast ? Math.min(1, f.counted / f.cast) : 0,
  p: known ? pctOf(f.counted, f.cast) : '—',
  counted: known ? fmt(f.counted) : '—',
  cast: known ? fmt(f.cast) : '—',
});
const DONE_FIRST: readonly CSt[] = ['decl', 'pend', 'count', 'await'];

function ranked(items: CountItem[]): CountItem[] {
  const by = items.filter((i) => i.n > 0).sort((a, b) => b.n - a.n);
  return items.map((i) => ({ ...i, rank: by.findIndex((x) => x.id === i.id) + 1 }));
}

export function govItems(govs: readonly CGov[]): CountItem[] {
  return ranked(
    govs.map((g) => {
      const s = countGov(g, true);
      return {
        id: g.id,
        name: name(g),
        st: placeStatus({ await: s.await, count: s.count, pend: s.pend, decl: s.decl }, s.n, s.counted),
        unread: !!g.unread,
        rank: 0,
        ...figures(s, s.known),
        open: g.wil.some((w) => tieState(w) === 'open'),
        dots: g.unread ? null : g.wil.map((w) => w.st).sort((a, b) => DONE_FIRST.indexOf(a) - DONE_FIRST.indexOf(b)),
        tie: null,
        published: false,
        ready: false,
        seats: 0,
      };
    }),
  );
}

export function wilItems(wils: readonly CWil[]): CountItem[] {
  return ranked(
    wils.map((w) => {
      const tie = tieState(w);
      return {
        id: String(w.id),
        name: name(w),
        st: w.st,
        unread: !!w.unread,
        rank: 0,
        ...figures(w, !w.unread),
        open: tie === 'open',
        dots: null,
        tie,
        published: w.published,
        ready: resultOf(w) === 'ready',
        seats: w.seats,
      };
    }),
  );
}

const holds = (i: CountItem, f: ListFilter): boolean =>
  f === 'all' || (f === 'tie' ? i.open : !i.unread && FILTER_OF[i.st] === f);
export const filterCounts = (items: readonly CountItem[]): Record<ListFilter, number> =>
  Object.fromEntries(
    FILTERS.map((f) => [f, items.filter((i) => holds(i, f)).length]),
  ) as Record<ListFilter, number>;

export function listed(items: readonly CountItem[], f: ListFilter, by: ListSort): CountItem[] {
  const l = items.filter((i) => holds(i, f));
  if (by === 'ballots') return l.sort((a, b) => b.n - a.n);
  if (by === 'progress') return l.sort((a, b) => b.k - a.k);
  if (by === 'name') return l.sort((a, b) => a.name.localeCompare(b.name, lang()));
  return l;
}

export function dotCounts(dots: readonly CSt[]): { d: number; c: number; w: number } {
  const n = (f: ListFilter) => dots.filter((s) => FILTER_OF[s] === f).length;
  return { d: n('done'), c: n('count'), w: n('await') };
}

export const SQUARES = 50;
const COLS = 10,
  PITCH = 12,
  SIDE = 10,
  R = 2.5;
export const SQUARES_BOX = `0 0 ${COLS * PITCH - 2} ${(SQUARES / COLS) * PITCH - 2}`;
export function squares(k: number, rtl: boolean): { on: string; off: string } {
  const lit = litTicks(k, SQUARES),
    e = SIDE - 2 * R;
  let on = '',
    off = '';
  for (let i = 0; i < SQUARES; i++) {
    const c = i % COLS,
      x = (rtl ? COLS - 1 - c : c) * PITCH,
      y = Math.floor(i / COLS) * PITCH,
      q = (dx: number, dy: number) => `a${R} ${R} 0 0 1 ${dx} ${dy}`,
      sq = `M${x + R} ${y}h${e}${q(R, R)}v${e}${q(-R, R)}h${-e}${q(-R, -R)}v${-e}${q(R, -R)}Z`;
    if (i < lit) on += sq;
    else off += sq;
  }
  return { on, off };
}
