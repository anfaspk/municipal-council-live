import { name, pts as ptsText } from '../../../domain/format';
import { backArrow, forwardArrow } from '../../../domain/locale';
import { wilOrder } from '../../../domain/places/places';
import { ranksOf } from '../../../domain/rank';
import { placeList, PlaceSort, voteShare } from '../../../domain/stats/place-list';
import { Gov, Village } from '../../../domain/stats/stats';
import { Band, BANDS, band, turnout } from '../../../domain/stats/turnout';


export type Tab = 'ov' | 'wil' | 'vil';
export const TABS: readonly Tab[] = ['ov', 'wil', 'vil'];

export interface DRow {
  id: number;
  name: string;
  reg: number;
  voted: number;
  t: number;
  share: number;
  rank: number;
  vil: Village[] | null;
  vilOf: number;
}
export interface VilRow extends Village {
  share: number;
}

export function dRows(
  g: Gov,
  vil: (wid: number) => Village[] | undefined = () => undefined,
  vilOf: (wid: number) => number | undefined = () => undefined,
): DRow[] {
  const rows = g.wils.map((r) => ({
    id: r.id,
    name: r.name,
    reg: r.reg,
    voted: r.voted,
    t: turnout(r),
    share: voteShare(r.voted, g.voted),
    rank: 0,
    vil: vil(r.id) ?? null,
    vilOf: vilOf(r.id) || r.voted,
  }));
  const rank = ranksOf(rows, (r) => r.t);
  rows.forEach((r, i) => {
    r.rank = rank[i]!;
  });
  return rows;
}

export const byTurnout = (rows: readonly DRow[]): DRow[] => rows.slice().sort((a, b) => b.t - a.t);
export const dTop = (rows: readonly DRow[]): DRow | undefined => byTurnout(rows)[0];

export const wilList = (rows: readonly DRow[], how: PlaceSort): DRow[] =>
  placeList(rows, how, (r) => wilOrder(r.id));

export function villageList(list: readonly Village[], total: number, q: string): VilRow[] {
  const s = q.trim().toLowerCase();
  return placeList(list, 'share', (v) => v.id)
    .map((v) => ({ ...v, share: voteShare(v.voted, total) }))
    .filter((v) => !s || name(v).toLowerCase().includes(s));
}

export function bandCounts(list: readonly Village[] | null): Record<Band, number> {
  const cnt: Record<Band, number> = { high: 0, mid: 0, low: 0 };
  (list || []).forEach((v) => {
    cnt[band(v.t)]++;
  });
  return cnt;
}
export const BANDS_DOWN: readonly Band[] = BANDS.slice().reverse();

export const tabDir = (from: Tab, to: Tab): number =>
  (TABS.indexOf(to) > TABS.indexOf(from) ? 1 : -1) * -1;

export function tabKey(from: Tab, key: string): Tab | null {
  const i = TABS.indexOf(from);
  const k =
    key === forwardArrow()
      ? i + 1
      : key === backArrow()
        ? i - 1
        : key === 'Home'
          ? 0
          : key === 'End'
            ? TABS.length - 1
            : null;
  return k === null ? null : TABS[(k + TABS.length) % TABS.length]!;
}

export const deltaText = (d: number, pts: string, what: string): string =>
  ptsText(d) + ' ' + pts + ' ' + what;
