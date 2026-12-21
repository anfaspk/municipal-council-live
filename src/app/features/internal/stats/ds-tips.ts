import { fmt, hourStr, pctOf } from '../../../domain/format';
import { stT } from './stats-strings';
import { DsSex, DsStats, DsTrio } from './ds.types';
import { itemName, of } from './ds.view';

export interface DsTipLine {
  label: string;
  value: string;
  sex?: 'm' | 'f';
  lead?: boolean;
}
export interface DsTipPart {
  id: number;
  name: string;
  value: string;
  share: string;
  k: number;
}
export interface DsTip {
  title: string;
  sub: string;
  lines: DsTipLine[];
  parts: DsTipPart[];
  note: string;
}

const txt = (n: number | null): string => (n === null ? '—' : fmt(n));
const share = (part: number | null, whole: number | null): string =>
  part === null || whole === null ? '—' : pctOf(part, whole);
const sum = (l: readonly (number | null)[]): number => l.reduce<number>((a, n) => a + (n ?? 0), 0);
const sexes = (x: DsTrio, s: DsSex, m: string, f: string): DsTipLine[] =>
  s === 'all'
    ? [
        { label: stT(m), value: txt(x.m), sex: 'm' },
        { label: stT(f), value: txt(x.f), sex: 'f' },
      ]
    : [];

export function hourTip(x: DsStats, s: DsSex, id: number | null, i: number): DsTip | null {
  const hour = x.hours[i];
  if (!hour) return null;
  const at = id === null ? -1 : x.items.findIndex((it) => it.id === id),
    pick = (h: (typeof x.hours)[number]): DsTrio => (at < 0 ? h.v : (h.items[at] ?? h.v)),
    v = of(pick(hour), s),
    day = sum(x.hours.map((h) => of(pick(h), s))),
    upTo = sum(x.hours.slice(0, i + 1).map((h) => of(pick(h), s)));
  const parts =
    at >= 0
      ? []
      : x.items
          .map((it, j) => ({ id: it.id, name: itemName(x.tab, it), n: of(hour.items[j], s) ?? 0 }))
          .sort((a, b) => b.n - a.n);
  const top = parts[0]?.n ?? 0;
  return {
    title: hourStr(hour.h) + ' – ' + hourStr(hour.h, 59),
    sub:
      at >= 0 ? itemName(x.tab, x.items[at]!) : stT(x.tab === 'dis' ? 'stAllTypes' : 'stAllYears'),
    lines: [
      { label: stT('stTipVotes'), value: txt(v), lead: true },
      ...sexes(pick(hour), s, 'stMen', 'stWomen'),
      { label: stT('stTipOfDay'), value: share(v, day) },
      { label: stT('stTipUpTo', { h: hourStr(hour.h, 59) }), value: fmt(upTo) },
    ],
    parts: parts.map((p) => ({
      id: p.id,
      name: p.name,
      value: fmt(p.n),
      share: share(p.n, v),
      k: top ? p.n / top : 0,
    })),
    note: hour.h === 8 ? stT('stEight', { h: hourStr(8) }) : '',
  };
}

export function rowTip(x: DsStats, s: DsSex, id: number): DsTip | null {
  const it = x.items.find((i) => i.id === id);
  if (!it) return null;
  const n = it.n,
    c = of(n.c, s),
    r = of(n.r, s),
    v = of(n.v, s);
  return {
    title: itemName(x.tab, it),
    sub: stT(x.tab === 'dis' ? 'stListDis' : 'stListYear'),
    lines: [
      ...(x.tab === 'dis' && n.c
        ? [
            { label: stT('stC'), value: txt(c) },
            { label: stT('stTipRegOfC'), value: share(r, c) },
          ]
        : []),
      { label: stT('stR'), value: txt(r) },
      { label: stT('stV'), value: txt(v), lead: true },
      ...sexes(n.v, s, 'stVM', 'stVF'),
      { label: stT('stTurn'), value: share(v, r) },
      { label: stT('stNV'), value: txt(of(n.nV, s)) },
      { label: stT('stTipOfAll'), value: share(v, of(x.total.v, s)) },
    ],
    parts: [],
    note: x.tab === 'dis' ? stT('stTipNVNote') : '',
  };
}
