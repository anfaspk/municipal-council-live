import { GEO } from '../../domain/geo/geo.data';
import { fmt } from '../../domain/format';
import { geoBox, geoRings, Pt, TvBox } from './tv-geometry-primitives';
import { Box, RingSpec } from './tv-callout-radial';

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
  w: 891,
  h: 893,
  text: LABEL_TEXT,
  hit: 0,
  bleed: 14,
  fig: 1,
};
export const fitOf = (box: TvBox): { s: number; m: number } => ({
  s: box.fig ?? Math.min(box.w / STAGE_W, box.h / STAGE_H),
  m: Math.max(1, box.text / LABEL_TEXT),
});

export const CARD_MAX = 280;
const NAME_PX = 7.5;
export function cardOf(r: CardStat, m: number): { w: number; count: string; name: string } {
  const count = fmt(r.voted) + ' / ' + fmt(r.reg),
    fit = Math.floor((CARD_MAX - 24) / NAME_PX),
    name = r.name.length > fit ? r.name.slice(0, fit - 1).trimEnd() + '…' : r.name;
  return {
    count,
    name,
    w: Math.min(CARD_MAX, Math.max(name.length * NAME_PX, 80, count.length * 6.9) + 24) * m,
  };
}
export function cardsW(rs: Iterable<CardStat>, m: number): number {
  const ws = Array.from(rs, (r) => cardOf(r, m).w).sort((a, o) => a - o);
  return ws.length ? ws[(ws.length - 1) >> 1]! : 0;
}
export const REACH = 26;
export function ringSpec(box: TvBox, m: number, region: Box): RingSpec {
  const edge = box.bleed / 2;
  return {
    left: -edge,
    right: box.w + edge,
    top: -edge,
    bottom: box.h + edge,
    cardH: 80 * m,
    gap: 12 * m,
    reach: REACH * m,
    region,
  };
}
const BAND = 0.8;
export interface RingBand {
  x: number;
  y: number;
}
export const ringBand = (box: TvBox, m: number, cardW: number): RingBand =>
  cardW
    ? {
        x: BAND * cardW + REACH * m - box.bleed / 2,
        y: BAND * (80 * m) + REACH * m - box.bleed / 2,
      }
    : { x: 0, y: 0 };
export const defaultRoom = (box: TvBox): number => {
  const fit = fitOf(box);
  return box.labels === false ? 0 : COLUMN_MAX * fit.s + (HEADROOM - COLUMN_MAX) * fit.m;
};
export function regionFrame(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox,
  room: number,
  band: RingBand = { x: 0, y: 0 },
): { geo: { i: number; c: Pt }[]; r0: Pt[][]; px: (p: Pt) => Pt } {
  const W = box.w,
    H = box.h;
  const geo = (GEO.wilPt[id] || []).filter((x) => ids.has(x.i));
  const r0 = geoRings(GEO.g[id]!.d),
    b0 = geoBox(r0),
    s0 = Math.max(b0[2] - b0[0], b0[3] - b0[1]),
    pad0 = s0 * (box.labels === false ? 0.1 : 0.06);
  const vb: [number, number, number, number] = [
    b0[0] - pad0,
    b0[1] - pad0,
    b0[2] - b0[0] + pad0 * 2,
    b0[3] - b0[1] + pad0 * 2 + s0 * 0.045,
  ];
  const free = H - 2 * band.y,
    down = geo.map((x) => x.c[1] - vb[1]),
    k = Math.min(
      (W - 2 * band.x) / vb[2],
      free / vb[3],
      ...down.map((d) => (free - room) / (vb[3] - d)),
    ),
    head = Math.max(0, ...down.map((d) => room - d * k));
  const ex = (W - vb[2] * k) / 2 - vb[0] * k,
    ey = (H - (vb[3] * k + head)) / 2 + head - vb[1] * k;
  return {
    geo,
    r0,
    px: (p: Pt): Pt => [p[0] * k + ex, p[1] * k + ey],
  };
}
