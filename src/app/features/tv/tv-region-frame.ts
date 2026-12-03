import { GEO } from '../../domain/geo/geo.data';
import { fmt } from '../../domain/format';
import { geoBox, geoRings, Pt, TvBox } from './tv-geometry-primitives';
import { CalloutSpec, placeCallouts } from './tv-callout-layout';
export interface CardStat {
  name: string;
  voted: number;
  reg: number;
}
export const STAGE_W = 727,
  STAGE_H = 732;
export const COLUMN_MAX = 140,
  HEADROOM = 170,
  LABEL_TEXT = 12.5;
export const REGION_STAGE: TvBox = {
  w: STAGE_W,
  h: STAGE_H,
  text: LABEL_TEXT,
  hit: 0,
  bleed: 14,
  keep: { x: 62, y: 82, w: 150, h: 210 },
};
export const fitOf = (box: TvBox): { s: number; m: number } => ({
  s: Math.min(box.w / STAGE_W, box.h / STAGE_H),
  m: Math.max(1, box.text / LABEL_TEXT),
});
export function cardOf(r: CardStat, m: number): { w: number; count: string } {
  const count = fmt(r.voted) + ' / ' + fmt(r.reg);
  return {
    count,
    w: (Math.max(r.name.length * 7.5, 80, count.length * 6.9) + 24) * m,
  };
}
export function calloutSpec(box: TvBox, m: number, colHalf: number): CalloutSpec {
  const edge = box.bleed / 2;
  return {
    left: -edge,
    right: box.w + edge,
    top: -edge,
    cardH: 80 * m,
    gap: 12 * m,
    lift: 12 * m,
    colHalf: colHalf + 4,
    keep: box.keep ?? null,
  };
}
export const defaultRoom = (box: TvBox): number => {
  const fit = fitOf(box);
  return box.labels === false ? 0 : COLUMN_MAX * fit.s + (HEADROOM - COLUMN_MAX) * fit.m;
};
export function labelRoom(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox,
  by: ReadonlyMap<number, CardStat>,
): number {
  const fit = fitOf(box),
    colMax = COLUMN_MAX * fit.s,
    spec = calloutSpec(box, fit.m, 17),
    base = defaultRoom(box);
  let room = base;
  for (let it = 0; it < 10; it++) {
    const f = regionFrame(id, ids, box, room),
      pts = f.geo.map((g) => f.px(g.c));
    if (!pts.length) break;
    const { slack } = placeCallouts(
      pts.map((p) => p[0]),
      pts.map((p) => p[1] - colMax - 7),
      pts.map((p) => p[1]),
      f.geo.map((g) => cardOf(by.get(g.i)!, fit.m).w),
      spec,
    );
    if (slack >= -0.5 && (room <= base || slack < 2)) break;
    room = Math.max(base, room - slack);
  }
  return room;
}
export function regionFrame(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox,
  room: number,
): { geo: { i: number; c: Pt }[]; r0: Pt[][]; g0: { d: string; c: Pt }; px: (p: Pt) => Pt } {
  const W = box.w,
    H = box.h;
  const geo = (GEO.wilPt[id] || []).filter((x) => ids.has(x.i));
  const g0 = GEO.g[id]!,
    r0 = geoRings(g0.d),
    b0 = geoBox(r0),
    s0 = Math.max(b0[2] - b0[0], b0[3] - b0[1]),
    pad0 = s0 * 0.1;
  const vb: [number, number, number, number] = [
    b0[0] - pad0,
    b0[1] - pad0,
    b0[2] - b0[0] + pad0 * 2,
    b0[3] - b0[1] + pad0 * 2 + s0 * 0.045,
  ];
  if (geo.length) {
    const k0 = Math.min(W / vb[2], H / vb[3]);
    let e = room / k0;
    if (H / (vb[3] + e) < W / vb[2]) e = (room * vb[3]) / (H - room);
    vb[1] -= e;
    vb[3] += e;
  }
  const k = Math.min(W / vb[2], H / vb[3]),
    ex = (W - vb[2] * k) / 2 - vb[0] * k,
    ey = (H - vb[3] * k) / 2 - vb[1] * k;
  return {
    geo,
    r0,
    g0: g0 as { d: string; c: Pt },
    px: (p: Pt): Pt => [p[0] * k + ex, p[1] * k + ey],
  };
}
