import { digits, fmt, pctOf } from '../../../domain/format';
import { listSep } from '../../../domain/locale';
import { stT } from './stats-strings';
import { DsItem, DsStats, DsTab, DsTrio } from './ds.types';
import { itemName } from './ds.view';

export const txt = (n: number | null): string => (n === null ? '—' : fmt(n));
export const share = (part: number | null, whole: number | null): string =>
  part === null || whole === null ? '—' : pctOf(part, whole);
const t = (x: DsTrio | null | undefined): number | null => x?.t ?? null;
const ratio = (part: number | null, whole: number | null): number | null =>
  part === null || !whole ? null : part / whole;

export function toneOf(tab: DsTab, items: readonly DsItem[], i: number): string {
  if (tab === 'dis') return 'k' + (i % 8);
  const it = items[i];
  if (!it || it.id === 0) return 'yn';
  const years = items.filter((x) => x.id !== 0),
    n = years.length - 1;
  return 'y' + (n < 1 ? 11 : Math.round((years.indexOf(it) / n) * 11));
}

export interface StKpi {
  key: 'c' | 'r' | 'v' | 'nV' | 'p' | 'ny';
  label: string;
  value: string;
  sub: string;
  k: number | null;
  fig: string;
}
export function tilesOf(x: DsStats): StKpi[] {
  const n = x.total,
    c = t(n.c),
    r = t(n.r),
    v = t(n.v),
    nv = t(n.nV),
    k = (p: number | null, w: number | null) => {
      const q = ratio(p, w);
      return q === null ? null : Math.max(0, Math.min(1, q));
    };
  const voted: StKpi = {
    key: 'v',
    label: stT('stV'),
    value: txt(v),
    sub: stT('stOfR', { p: share(v, r) }),
    k: k(v, r),
    fig: 'ds.' + x.tab + '.v',
  };
  if (x.tab === 'dis')
    return [
      { key: 'c', label: stT('stC'), value: txt(c), sub: stT('stCSub'), k: null, fig: 'ds.dis.c' },
      {
        key: 'r',
        label: stT('stR'),
        value: txt(r),
        sub: stT('stOfC', { p: share(r, c) }),
        k: k(r, c),
        fig: 'ds.dis.r',
      },
      voted,
      {
        key: 'nV',
        label: stT('stNV'),
        value: txt(nv),
        sub: stT('stNVDis'),
        k: k(nv, c),
        fig: 'ds.dis.nV',
      },
      {
        key: 'p',
        label: stT('stPart'),
        value: share(v, c),
        sub: stT('stPartSub'),
        k: k(v, c),
        fig: 'ds.dis.p',
      },
    ];
  const newest = x.items
    .filter((i) => i.id !== 0)
    .reduce<DsItem | null>((a, i) => (!a || i.id > a.id ? i : a), null);
  return [
    { key: 'r', label: stT('stR'), value: txt(r), sub: stT('stRSub'), k: null, fig: 'ds.year.r' },
    voted,
    {
      key: 'nV',
      label: stT('stNV'),
      value: txt(nv),
      sub: stT('stOfR', { p: share(nv, r) }),
      k: k(nv, r),
      fig: 'ds.year.nV',
    },
    ...(newest
      ? [
          {
            key: 'ny' as const,
            label: stT('stNewest', { y: digits(newest.id) }),
            value: txt(t(newest.n.r)),
            sub: stT('stOfR', { p: share(t(newest.n.r), r) }),
            k: k(t(newest.n.r), r),
            fig: 'ds.year.ny',
          },
        ]
      : []),
  ];
}

export interface StStep {
  key: 'c' | 'r' | 'v';
  label: string;
  value: string;
  k: number;
  share: string;
}
export interface StDrop {
  key: 'nr' | 'nv';
  label: string;
  value: string;
  share: string;
}
export interface StFunnel {
  steps: StStep[];
  drops: StDrop[];
}
export function funnelOf(x: DsStats): StFunnel {
  const n = x.total,
    c = t(n.c),
    r = t(n.r),
    v = t(n.v),
    dis = x.tab === 'dis' && c !== null,
    first = dis ? c : r,
    step = (key: StStep['key'], label: string, val: number | null): StStep => ({
      key,
      label: stT(label),
      value: txt(val),
      k: Math.max(0, Math.min(1, ratio(val, first) ?? 0)),
      share: share(val, first),
    }),
    gap = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  return {
    steps: [...(dis ? [step('c', 'stC', c)] : []), step('r', 'stR', r), step('v', 'stV', v)],
    drops: [
      ...(dis
        ? [
            {
              key: 'nr' as const,
              label: stT('stNotReg'),
              value: txt(gap(c, r)),
              share: stT('stOfC', { p: share(gap(c, r), c) }),
            },
          ]
        : []),
      {
        key: 'nv',
        label: stT('stRegNotV'),
        value: txt(gap(r, v)),
        share: stT('stOfR', { p: share(gap(r, v), r) }),
      },
    ],
  };
}

export interface StSlice {
  id: number;
  name: string;
  tone: string;
  value: string;
  share: string;
  d: string;
}
export interface StDonut {
  slices: StSlice[];
  total: string;
  label: string;
}
const pt = (a: number, rad: number): string => {
  const x = 100 + rad * Math.sin(2 * Math.PI * a),
    y = 100 - rad * Math.cos(2 * Math.PI * a);
  return x.toFixed(2) + ' ' + y.toFixed(2);
};
export function arcPath(a0: number, a1: number, R = 92, r = 60): string {
  const b = Math.min(a1, a0 + 0.99999),
    large = b - a0 > 0.5 ? 1 : 0;
  return (
    `M${pt(a0, R)}A${R} ${R} 0 ${large} 1 ${pt(b, R)}` +
    `L${pt(b, r)}A${r} ${r} 0 ${large} 0 ${pt(a0, r)}Z`
  );
}
export function donutOf(x: DsStats): StDonut {
  const dis = x.tab === 'dis',
    base = (it: DsItem) => Math.max(0, (dis ? t(it.n.c) : t(it.n.r)) ?? 0),
    sum = x.items.reduce((a, it) => a + base(it), 0);
  let at = 0;
  const slices: StSlice[] = [];
  x.items.forEach((it, i) => {
    const n = base(it);
    if (!sum || !n) return;
    const a0 = at;
    at += n / sum;
    slices.push({
      id: it.id,
      name: itemName(x.tab, it),
      tone: toneOf(x.tab, x.items, i),
      value: fmt(n),
      share: pctOf(n, sum),
      d: arcPath(a0, at),
    });
  });
  return { slices, total: fmt(sum), label: stT(dis ? 'stC' : 'stR') };
}

export interface StRank {
  id: number;
  name: string;
  tone: string;
  turn: string;
  k: number;
  up: boolean;
  aria: string;
}
export interface StRanks {
  rows: StRank[];
  avg: string;
  avgK: number;
}
export function ranksOf(x: DsStats): StRanks {
  const avg = ratio(t(x.total.v), t(x.total.r)),
    rows = x.items
      .map((it, i) => ({ it, i, p: ratio(t(it.n.v), t(it.n.r)) }))
      .filter((r): r is { it: DsItem; i: number; p: number } => r.p !== null);
  if (x.tab === 'dis') rows.sort((a, b) => b.p - a.p);
  const max = Math.max(avg ?? 0, ...rows.map((r) => r.p));
  return {
    avg: share(t(x.total.v), t(x.total.r)),
    avgK: max && avg !== null ? avg / max : 0,
    rows: rows.map(({ it, i, p }) => {
      const name = itemName(x.tab, it),
        turn = share(t(it.n.v), t(it.n.r));
      return {
        id: it.id,
        name,
        tone: toneOf(x.tab, x.items, i),
        turn,
        k: max ? p / max : 0,
        up: avg !== null && p > avg,
        aria: name + ': ' + stT('stTurn') + ' ' + turn,
      };
    }),
  };
}

export interface StSexRow {
  id: number;
  name: string;
  m: string;
  f: string;
  km: number;
  kf: number;
  turnM: string;
  turnF: string;
  aria: string;
}
export function sexesOf(x: DsStats): StSexRow[] {
  const max = Math.max(0, ...x.items.flatMap((it) => [it.n.v.m ?? 0, it.n.v.f ?? 0]));
  return x.items.map((it) => {
    const { m, f } = it.n.v,
      name = itemName(x.tab, it),
      turnM = share(m, it.n.r.m),
      turnF = share(f, it.n.r.f);
    return {
      id: it.id,
      name,
      m: txt(m),
      f: txt(f),
      km: max && m !== null ? m / max : 0,
      kf: max && f !== null ? f / max : 0,
      turnM,
      turnF,
      aria:
        name +
        ': ' +
        [
          stT('stVM') + ' ' + txt(m) + ' (' + turnM + ')',
          stT('stVF') + ' ' + txt(f) + ' (' + turnF + ')',
        ].join(listSep()),
    };
  });
}
