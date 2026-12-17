import { fmt, pctOf } from '../../../domain/format';
import { itemName } from '../stats/ds.view';
import { DsStats } from '../stats/ds.types';
import type { StTab } from '../stats/stats-address';
import { mfT } from './map-full-strings';

export interface DsBar {
  id: number;
  name: string;
  pct: string;
  k: number;
  top: boolean;
  aria: string;
}
export interface DsBars {
  head: string;
  rows: DsBar[];
}

const turnout = (v: number | null, r: number | null): number | null =>
  v === null || r === null || r <= 0 ? null : v / r;

export function dsBarsOf(x: DsStats): DsBars {
  const ks = x.items.map((it) => turnout(it.n.v.t, it.n.r.t)),
    max = Math.max(-1, ...ks.map((k) => k ?? -1));
  const rows = x.items.map((it, i) => {
    const k = ks[i] ?? null,
      v = it.n.v.t,
      r = it.n.r.t,
      name = itemName(x.tab, it),
      pct = v === null || r === null || r <= 0 ? '—' : pctOf(v, r);
    return {
      id: it.id,
      name,
      pct,
      k: k === null ? 0 : Math.max(0, Math.min(1, k)),
      top: k !== null && max >= 0 && k === max,
      aria: mfT('dsChRow', {
        n: name,
        p: pct,
        v: v === null ? '—' : fmt(v),
        r: r === null ? '—' : fmt(r),
      }),
    };
  });
  const v = x.total.v.t,
    r = x.total.r.t;
  return {
    head: v === null || r === null ? '' : mfT('dsChHead', { v: fmt(v), r: fmt(r) }),
    rows,
  };
}

export function statsHref(gov: number | null, tab: StTab | null, en: boolean): string {
  const p = new URLSearchParams();
  if (tab === 'year' || tab === 'hours') p.set('tab', tab);
  if (gov !== null) p.set('gov', String(gov));
  if (en) p.set('lang', 'en');
  const s = p.toString();
  return '/internal/statistics' + (s ? '?' + s : '');
}
