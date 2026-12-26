import { CFigs, CGov, CSt, CWil, leftOf } from '../../../domain/count/count';
import { fmt, pctOf } from '../../../domain/format';
import type { Geo } from '../../../domain/geo/geo.data';

export type StatusCounts = Readonly<Record<CSt, number>>;

export function figures(f: CFigs & { known: boolean }) {
  const n = (v: number): string => (f.known ? fmt(v) : '—'),
    p = (v: number): string => (f.known ? pctOf(v, f.cast) : '—');
  return {
    p: p(f.counted),
    k: f.cast ? Math.min(1, f.counted / f.cast) : 0,
    counted: n(f.counted),
    cast: n(f.cast),
    left: n(leftOf(f)),
    m: n(f.m),
    f: n(f.f),
    mP: p(f.m),
    fP: p(f.f),
  };
}
export function placeStatus(c: StatusCounts, n: number, counted: number): CSt {
  if (n && c.decl === n) return 'decl';
  if (n && c.decl + c.pend === n) return 'pend';
  return counted > 0 || c.count > 0 ? 'count' : 'await';
}

export type TieState = 'open' | 'drawn' | null;
export const tieState = (w: CWil): TieState =>
  w.st === 'await' ? null : w.drawn ? 'drawn' : w.conflict ? 'open' : null;

export interface WilHead {
  st: CSt;
  unread: boolean;
  p: string;
  k: number;
  seats: number;
  cands: number;
  counted: string;
  cast: string;
  left: string;
  m: string;
  f: string;
  cP: string;
  mP: string;
  fP: string;
}
export function headOf(w: CWil): WilHead {
  const figs = figures({ ...w, known: !w.unread });
  return {
    ...figs,
    st: w.st,
    unread: !!w.unread,
    seats: w.seats,
    cands: w.detail ? w.cands.length : 0,
    cP: figs.p,
  };
}


export type Place =
  { k: 'nat' } | { k: 'gov'; gid: string } | { k: 'wil'; gid: string; wid: number };
export const NAT: Place = { k: 'nat' };
export const placeKey = (p: Place): string =>
  p.k === 'nat' ? 'nat' : p.k === 'gov' ? 'g' + p.gid : 'w' + p.wid;
export function placeOf(
  key: unknown,
  count: { gov(id: string): CGov | null; wilById(id: number): CWil | null },
): Place {
  const k = typeof key === 'string' ? key : '',
    w = k.startsWith('w') ? count.wilById(+k.slice(1)) : null;
  if (w) return { k: 'wil', gid: w.gid, wid: w.id };
  return k.startsWith('g') && count.gov(k.slice(1)) ? { k: 'gov', gid: k.slice(1) } : NAT;
}
export const upOf = (p: Place): Place => (p.k === 'wil' ? { k: 'gov', gid: p.gid } : NAT);

export function siblingOf(govs: readonly CGov[], p: Place, step: 1 | -1): Place | null {
  if (p.k === 'nat') return null;
  if (p.k === 'gov') {
    const i = govs.findIndex((g) => g.id === p.gid);
    const g = i < 0 ? null : govs[(i + step + govs.length) % govs.length];
    return g && govs.length > 1 ? { k: 'gov', gid: g.id } : null;
  }
  const wils = govs.find((g) => g.id === p.gid)?.wil ?? [],
    i = wils.findIndex((w) => w.id === p.wid),
    w = i < 0 ? null : wils[(i + step + wils.length) % wils.length];
  return w && wils.length > 1 ? { k: 'wil', gid: p.gid, wid: w.id } : null;
}

export interface WalkStep {
  place: Place;
  ms: number;
}
export function walkSteps(govs: readonly CGov[], sec: number): WalkStep[] {
  const per = sec * 1000,
    hold = Math.max(4500, per),
    out: WalkStep[] = [{ place: NAT, ms: hold }];
  for (const g of govs) {
    out.push({ place: { k: 'gov', gid: g.id }, ms: hold });
    for (const w of g.wil) out.push({ place: { k: 'wil', gid: g.id, wid: w.id }, ms: per });
  }
  return out;
}
export const walkFrom = (steps: readonly WalkStep[], p: Place): number =>
  Math.max(
    0,
    steps.findIndex((s) => placeKey(s.place) === placeKey(p)),
  );


export interface MapGeom {
  box: string;
  perPx: number;
  k: number;
  r: number;
  shapes: { id: string; d: string }[];
  pins: { id: number; x: number; y: number; st: CSt | 'unread' }[];
}
export function nearestPin(
  pins: readonly { id: number; x: number; y: number }[],
  x: number,
  y: number,
): number | null {
  let best: number | null = null,
    d = Infinity;
  for (const p of pins) {
    const k = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (k < d) [best, d] = [p.id, k];
  }
  return best;
}
export function mapGeom(
  geo: Geo,
  govs: readonly CGov[],
  gid: string | null,
  width: number,
  height = 0,
): MapGeom {
  const st = new Map<number, CSt | 'unread'>();
  for (const g of govs) for (const w of g.wil) st.set(w.id, w.unread ? 'unread' : w.st);
  let x = 0,
    y = 0,
    w = geo.w,
    h = geo.h;
  const one = gid ? geo.g[gid] : undefined;
  if (one) {
    const [x0, y0, x1, y1] = one.b,
      pad = Math.max(8, (x1 - x0) * 0.06);
    [x, y, w, h] = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
  }
  const perPx = Math.max(w / Math.max(1, width), height > 0 ? h / height : 0),
    ids = one ? [gid!] : Object.keys(geo.g);
  return {
    box: [x, y, w, h].map((v) => +v.toFixed(2)).join(' '),
    perPx,
    k: +perPx.toFixed(3),
    r: +((one ? 7 : 5) * perPx).toFixed(2),
    shapes: ids.map((id) => ({ id, d: geo.g[id]!.d })),
    pins: ids.flatMap((id) =>
      (geo.wilPt[id] ?? []).map((p) => ({
        id: p.i,
        x: p.c[0],
        y: p.c[1],
        st: st.get(p.i) ?? 'await',
      })),
    ),
  };
}
