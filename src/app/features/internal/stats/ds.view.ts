import { digits, fmt, pctOf } from '../../../domain/format';
import { lang, listSep } from '../../../domain/locale';
import { stT } from './stats-strings';
import { DsCount, DsItem, DsSex, DsStats, DsTab, DsTrio } from './ds.types';

export const of = (x: DsTrio | null | undefined, s: DsSex): number | null =>
  !x ? null : s === 'm' ? x.m : s === 'f' ? x.f : x.t;
const share = (part: number | null, whole: number | null): string =>
  part === null || whole === null ? '—' : pctOf(part, whole);

const baseOf = (tab: DsTab, n: DsCount): DsTrio => (tab === 'dis' && n.c ? n.c : n.r);

export function itemName(tab: DsTab, x: DsItem): string {
  if (tab === 'year') return x.id === 0 ? stT('stYearNone') : digits(x.id);
  return (lang() === 'en' && x.en) || x.ar || x.en;
}

export interface DsRow {
  id: number;
  name: string;
  c: string | null;
  r: string;
  v: string;
  turn: string;
  kb: number;
  kr: number;
  kv: number;
  top: boolean;
  aria: string;
}
export function rowsOf(x: DsStats, s: DsSex): DsRow[] {
  const base = (it: DsItem) => of(baseOf(x.tab, it.n), s) ?? 0,
    max = Math.max(0, ...x.items.map(base)),
    k = (n: number | null) => (max && n !== null ? n / max : 0);
  return x.items.map((it) => {
    const r = of(it.n.r, s),
      v = of(it.n.v, s),
      c = x.tab === 'dis' ? of(it.n.c, s) : null,
      name = itemName(x.tab, it),
      turn = share(v, r),
      txt = (n: number | null) => (n === null ? '—' : fmt(n));
    const parts = [
      ...(x.tab === 'dis' ? [stT('stC') + ' ' + txt(c)] : []),
      stT('stR') + ' ' + txt(r),
      stT('stV') + ' ' + txt(v),
      stT('stTurn') + ' ' + turn,
    ];
    return {
      id: it.id,
      name,
      c: x.tab === 'dis' ? txt(c) : null,
      r: txt(r),
      v: txt(v),
      turn,
      kb: k(base(it)),
      kr: k(r),
      kv: k(v),
      top: max > 0 && base(it) === max,
      aria: name + ': ' + parts.join(listSep()),
    };
  });
}

export interface DsSplit {
  key: 'c' | 'r' | 'v' | 'nV';
  label: string;
  m: number | null;
  f: number | null;
  pm: number;
  pf: number;
}
export interface DsFocus {
  name: string;
  turnM: string;
  turnF: string;
  splits: DsSplit[];
}
export function focusOf(x: DsStats, id: number | null): DsFocus {
  const it = id === null ? undefined : x.items.find((i) => i.id === id),
    n = it ? it.n : x.total;
  const keys: DsSplit['key'][] = x.tab === 'dis' ? ['c', 'r', 'v', 'nV'] : ['r', 'v', 'nV'];
  const label = { c: 'stC', r: 'stR', v: 'stV', nV: 'stNV' } as const;
  return {
    name: it ? itemName(x.tab, it) : stT(x.tab === 'dis' ? 'stAllTypes' : 'stAllYears'),
    turnM: share(n.v.m, n.r.m),
    turnF: share(n.v.f, n.r.f),
    splits: keys.map((key) => {
      const t = n[key],
        m = t?.m ?? null,
        f = t?.f ?? null,
        both = (m ?? 0) + (f ?? 0);
      return {
        key,
        label: stT(label[key]),
        m,
        f,
        pm: both ? (m ?? 0) / both : 0,
        pf: both ? (f ?? 0) / both : 0,
      };
    }),
  };
}
