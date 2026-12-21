import { fmt, hourStr, hourTick, name } from '../../../domain/format';
import { regionName, WILAYAT } from '../../../domain/places/places';
import { stT } from './stats-strings';
import { DsAt, DsStats, DsTab, DsTrio } from './ds.types';
import { itemName } from './ds.view';
import { share, toneOf, txt } from './ds-charts';

const t = (x: DsTrio | null | undefined): number | null => x?.t ?? null;
const ratio = (part: number | null, whole: number | null): number | null =>
  part === null || !whole ? null : part / whole;

export interface StSeg {
  id: number;
  tone: string;
  k: number;
}
export interface StHourCol {
  h: number;
  label: string;
  value: string;
  k: number;
  segs: StSeg[];
  top: boolean;
  aria: string;
}
export interface StHours {
  cols: StHourCol[];
  line: string;
  total: string;
  peak: string;
  eight: boolean;
}
export function hoursOf(x: DsStats, id: number | null): StHours {
  const at = id === null ? -1 : x.items.findIndex((i) => i.id === id),
    tot = (h: DsStats['hours'][number]) => Math.max(0, t(at < 0 ? h.v : h.items[at]) ?? 0),
    max = Math.max(0, ...x.hours.map(tot)),
    day = x.hours.reduce((a, h) => a + tot(h), 0),
    n = x.hours.length;
  let run = 0;
  const pts: string[] = [];
  const cols = x.hours.map((h, i) => {
    const v = tot(h),
      label = hourTick(h.h);
    run += v;
    pts.push(
      (((i + 0.5) / n) * 100).toFixed(2) + ',' + (100 - (day ? run / day : 0) * 100).toFixed(2),
    );
    const segs: StSeg[] =
      at >= 0
        ? [{ id: x.items[at]!.id, tone: toneOf(x.tab, x.items, at), k: 1 }]
        : x.items.map((it, j) => ({
            id: it.id,
            tone: toneOf(x.tab, x.items, j),
            k: v ? Math.max(0, t(h.items[j]) ?? 0) / v : 0,
          }));
    return {
      h: h.h,
      label,
      value: fmt(v),
      k: max ? v / max : 0,
      segs: segs.filter((s) => s.k > 0),
      top: max > 0 && v === max,
      aria: stT('stHourA', { h: hourStr(h.h), n: fmt(v) }),
    };
  });
  const peak = cols.find((c) => c.top);
  return {
    cols,
    line: pts.join(' '),
    total: fmt(day),
    peak: peak ? hourStr(peak.h) + ' – ' + hourStr(peak.h, 59) : '—',
    eight: x.hours.some((h) => h.h === 8),
  };
}

export type StSortKey = 'order' | 'c' | 'r' | 'v' | 'turn' | 'reg';
export interface StSort {
  key: StSortKey;
  down: boolean;
}
export interface StPlaceRow {
  at: DsAt;
  name: string;
  c: string;
  r: string;
  v: string;
  turn: string;
  reg: string;
  k: number;
  here: boolean;
  none: boolean;
}
export const placeName = (at: DsAt): string =>
  at.scope === 'region'
    ? regionName(at.id)
    : at.scope === 'wilayat'
      ? name(WILAYAT.find((w) => w.id === at.id))
      : stT('stOman');

export function placesOf(
  reads: readonly { at: DsAt; stats: DsStats | null }[],
  here: DsAt,
  sort: StSort,
): StPlaceRow[] {
  const nums = reads.map((p, i) => {
    const n = p.stats?.total;
    return {
      p,
      i,
      c: t(n?.c),
      r: t(n?.r),
      v: t(n?.v),
      turn: n ? ratio(t(n.v), t(n.r)) : null,
      reg: n ? ratio(t(n.r), t(n.c)) : null,
    };
  });
  const max = Math.max(0, ...nums.map((x) => x.turn ?? 0));
  const by = sort.key;
  const sorted =
    by === 'order'
      ? [...nums]
      : [...nums].sort((a, b) => {
          const va = a[by],
            vb = b[by];
          if (va === null || vb === null) return va === null ? (vb === null ? a.i - b.i : 1) : -1;
          return sort.down ? vb - va : va - vb;
        });
  if (by === 'order' && !sort.down) sorted.reverse();
  return sorted.map(({ p, c, r, v, turn }) => ({
    at: p.at,
    name: placeName(p.at),
    c: txt(c),
    r: txt(r),
    v: txt(v),
    turn: p.stats ? share(v, r) : '—',
    reg: p.stats ? share(r, c) : '—',
    k: max && turn !== null ? turn / max : 0,
    here: p.at.scope === here.scope && p.at.id === here.id,
    none: !p.stats,
  }));
}

export interface StFact {
  key: string;
  label: string;
  value: string;
  sub: string;
}
export function factsOf(x: DsStats): StFact[] {
  const dis = x.tab === 'dis',
    named = x.items.map((it) => ({
      it,
      name: itemName(x.tab, it),
      turn: ratio(t(it.n.v), t(it.n.r)),
      base: (dis ? t(it.n.c) : t(it.n.r)) ?? null,
    })),
    withTurn = named.filter((n) => n.turn !== null && (t(n.it.n.r) ?? 0) > 0),
    best = withTurn.reduce<(typeof named)[number] | null>(
      (a, n) => (!a || n.turn! > a.turn! ? n : a),
      null,
    ),
    worst = withTurn.reduce<(typeof named)[number] | null>(
      (a, n) => (!a || n.turn! < a.turn! ? n : a),
      null,
    ),
    big = named.reduce<(typeof named)[number] | null>(
      (a, n) => ((n.base ?? -1) > (a?.base ?? -1) ? n : a),
      null,
    ),
    baseAll = dis ? t(x.total.c) : t(x.total.r),
    hours = hoursOf(x, null),
    out: StFact[] = [];
  if (best)
    out.push({
      key: 'best',
      label: stT(dis ? 'stBestDis' : 'stBestYear'),
      value: best.name,
      sub: stT('stTurnIs', { p: share(t(best.it.n.v), t(best.it.n.r)) }),
    });
  if (worst && worst !== best)
    out.push({
      key: 'worst',
      label: stT(dis ? 'stWorstDis' : 'stWorstYear'),
      value: worst.name,
      sub: stT('stTurnIs', { p: share(t(worst.it.n.v), t(worst.it.n.r)) }),
    });
  if (big && big.base !== null)
    out.push({
      key: 'big',
      label: stT(dis ? 'stBigDis' : 'stBigYear'),
      value: big.name,
      sub: stT(dis ? 'stOfC' : 'stOfR', { p: share(big.base, baseAll) }),
    });
  if (hours.cols.some((c) => c.top))
    out.push({ key: 'peak', label: stT('stPeak'), value: hours.peak, sub: stT('stPeakSub') });
  return out;
}

export const tabKey = (tab: DsTab, dis: string, year: string): string =>
  tab === 'dis' ? dis : year;
