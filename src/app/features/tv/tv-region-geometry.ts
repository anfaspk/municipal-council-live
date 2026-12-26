import { uid } from '../../shared/ui/uid';
import { Gov } from '../../domain/stats/stats';
import { Band, band } from '../../domain/stats/turnout';
import {
  Pt,
  f2,
  geoRings,
  geoBox,
  lifts,
  Lift,
  Rect,
  Ellipse,
  Spot,
  TvBox,
} from './tv-geometry-primitives';
import { Box, heldCallouts, ringCallouts } from './tv-callout-radial';
import {
  cardOf,
  cardsW,
  COLUMN_MAX,
  defaultRoom,
  fitOf,
  regionFrame,
  REGION_STAGE,
  ringBand,
  ringSpec,
} from './tv-region-frame';
import type { RingBand } from './tv-region-frame';
export { REGION_STAGE, STAGE_H, STAGE_W } from './tv-region-frame';
export interface WilayatStat {
  id: number;
  name: string;
  voted: number;
  reg: number;
  t: number;
  band: Band;
  rank: number;
  i: number;
}

export function wilayatStats(g: Gov): WilayatStat[] {
  const rows = g.wils.map((r) => {
    const t = r.reg ? (r.voted / r.reg) * 100 : 0;
    return { id: r.id, name: r.name, voted: r.voted, reg: r.reg, t, band: band(t), rank: 0, i: 0 };
  });
  rows
    .sort((a, b) => b.t - a.t)
    .forEach((r, i) => {
      r.rank = i + 1;
      r.i = i;
    });
  return rows;
}

export interface RegionColumn {
  id: number;
  i: number;
  j: number;
  band: Band;
  h: string;
  glow: Ellipse;
  arc: Ellipse;
  body: string;
  cap: Ellipse;
  pt: Spot;
  hit?: Spot & { r: string };
}
export interface RegionLabel {
  id: number;
  i: number;
  j: number;
  band: Band;
  name: string;
  t: number;
  count: string;
  lead: string;
  dot: Spot;
  bg: Rect;
  top: Rect;
  nm: Spot;
  pc: Spot;
  ct: Spot;
}
export interface RegionColumns {
  id: string;
  size: number;
  viewBox: string;
  cols: RegionColumn[];
  labels: RegionLabel[];
  text?: number;
}
export interface RegionShape {
  id: string;
  viewBox: string;
  d: string;
  ext: Lift[];
  grid: Rect;
  scan: Rect & { sy: string };
  pattern: { step: string; d: string; sw: string };
  blur: string;
  traceSw: string;
  cometSw: string;
  shock: (Spot & { r: string; sw: string }) | null;
  columns: RegionColumns | null;
}

export interface RegionPoint {
  id: number;
  at: Pt;
}

export function regionShape(
  id: string,
  wil: WilayatStat[],
  box: TvBox = REGION_STAGE,
): RegionShape {
  const by = new Map(wil.map((w) => [w.id, w] as const)),
    ids = new Set(by.keys()),
    labelled = box.labels !== false && wil.length > 0,
    { m } = fitOf(box),
    band = labelled ? ringBand(box, m, cardsW(wil, m)) : undefined,
    { shape, points } = regionBase(id, ids, box, defaultRoom(box), band),
    g = shape.grid,
    outline: Box = { l: +g.x, t: +g.y, r: +g.x + +g.w, b: +g.y + +g.h };
  return {
    ...shape,
    columns: points.length
      ? regionColumns(
          points.map((p) => ({ at: p.at, r: by.get(p.id)! })),
          box,
          outline,
          wil.length,
        )
      : null,
  };
}

export function holdRegion(
  old: RegionShape,
  wil: WilayatStat[],
  box: TvBox = REGION_STAGE,
): RegionShape | null {
  const was = old.columns,
    by = new Map(wil.map((w) => [w.id, w] as const));
  if (!was || was.cols.some((c) => !by.has(c.id)) || was.size !== wil.length) return null;
  const g = old.grid,
    outline: Box = { l: +g.x, t: +g.y, r: +g.x + +g.w, b: +g.y + +g.h },
    pts = was.cols.map((c) => ({ at: [+c.pt.cx, +c.pt.cy] as Pt, r: by.get(c.id)! }));
  return { ...old, columns: regionColumns(pts, box, outline, wil.length, was) };
}

export function regionBase(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox = REGION_STAGE,
  room: number = defaultRoom(box),
  band?: RingBand,
): { shape: RegionShape; points: RegionPoint[] } {
  const W = box.w,
    H = box.h;
  const { geo, r0, px } = regionFrame(id, ids, box, room, band);
  const d = r0
    .map(
      (r) =>
        'M' +
        r
          .map((p) => {
            const q = px(p);
            return q[0].toFixed(1) + ' ' + q[1].toFixed(1);
          })
          .join(' L') +
        'Z',
    )
    .join('');
  const rs = geoRings(d),
    b = geoBox(rs),
    w = b[2] - b[0],
    h = b[3] - b[1],
    s = Math.max(w, h);
  const step = s / 26,
    sw = s * 0.0042;
  const shape: RegionShape = {
    id: uid('tvs'),
    viewBox: [0, 0, W, H].map(f2).join(' '),
    d,
    ext: lifts(9, s * 0.045),
    grid: { x: f2(b[0]), y: f2(b[1]), w: f2(w), h: f2(h) },
    scan: {
      x: f2(b[0]),
      y: f2(b[1] - h * 0.22),
      w: f2(w),
      h: f2(h * 0.22),
      sy: f2(h * 1.22) + 'px',
    },
    pattern: { step: f2(step), d: 'M' + f2(step) + ' 0H0V' + f2(step), sw: f2(sw * 0.35) },
    blur: f2(s * 0.03),
    traceSw: f2(sw),
    cometSw: f2(sw * 2.2),
    shock: geo.length
      ? { cx: f2((b[0] + b[2]) / 2), cy: f2((b[1] + b[3]) / 2), r: f2(s * 0.62), sw: f2(sw * 1.4) }
      : null,
    columns: null,
  };
  return { shape, points: geo.map((x) => ({ id: x.i, at: px(x.c) })) };
}

function regionColumns(
  pts: { at: Pt; r: WilayatStat }[],
  box: TvBox,
  outline: Box,
  size: number,
  was?: RegionColumns,
): RegionColumns {
  const { s: fs, m } = fitOf(box),
    top = COLUMN_MAX * fs;
  const cl = pts.map((x) => ({
    r: x.r,
    X: x.at[0],
    Y: x.at[1],
    h: (top * x.r.t) / 100,
    T: x.at[1] - (top * x.r.t) / 100,
  }));
  let dmin = 1e9;
  cl.forEach((a, i) => {
    cl.forEach((o, j) => {
      if (j > i) dmin = Math.min(dmin, Math.hypot(a.X - o.X, (a.Y - o.Y) * 1.6));
    });
  });
  const cw = Math.max(9, Math.min(17, dmin * 0.32)),
    ry = cw * 0.4;
  const turns = new Map(was?.cols.map((c) => [c.id, c.j]));
  const cols = cl
    .slice()
    .sort((a, o) => a.Y - o.Y)
    .map(({ r, X, Y, h, T }): RegionColumn => ({
      id: r.id,
      i: r.i,
      j: turns.get(r.id) ?? r.i,
      band: r.band,
      h: f2(h) + 'px',
      glow: { cx: f2(X), cy: f2(Y), rx: f2(cw * 2.1), ry: f2(ry * 2.1) },
      arc: { cx: f2(X), cy: f2(Y), rx: f2(cw * 1.3), ry: f2(ry * 1.3) },
      body:
        'M' +
        f2(X - cw) +
        ' ' +
        f2(Y) +
        'V' +
        f2(T) +
        'A' +
        f2(cw) +
        ' ' +
        f2(ry) +
        ' 0 0 0 ' +
        f2(X + cw) +
        ' ' +
        f2(T) +
        'V' +
        f2(Y) +
        'A' +
        f2(cw) +
        ' ' +
        f2(ry) +
        ' 0 0 1 ' +
        f2(X - cw) +
        ' ' +
        f2(Y) +
        'Z',
      cap: { cx: f2(X), cy: f2(T), rx: f2(cw), ry: f2(ry) },
      pt: { cx: f2(X), cy: f2(Y) },
      ...(box.hit > 0 && {
        hit: { cx: f2(X), cy: f2((T + Y) / 2), r: f2(Math.max(box.hit, Y - T + ry * 2) / 2) },
      }),
    }));
  const id = was?.id ?? uid('tvk');
  if (box.labels === false)
    return { id, size, viewBox: '0 0 ' + box.w + ' ' + box.h, cols, labels: [] };
  const stats = cl.map((o) => cardOf(o.r, m)),
    ring = cl.map((o) => ({ x: o.X, t: o.T, b: o.Y, rx: cw, ry })),
    ws = stats.map((x) => x.w),
    spec = ringSpec(box, m, outline),
    placed = new Map(was?.labels.map((l) => [l.id, l])),
    cards =
      (was &&
        heldCallouts(
          ring,
          ws,
          cl.map((o) => heldAt(placed.get(o.r.id)!)),
          spec,
        )) ??
      ringCallouts(ring, ws, spec);
  const labels = cl
    .map((o, k): RegionLabel => {
      const { cx, cy, lead, dot } = cards[k]!,
        hw = cards[k]!.w / 2,
        hh = cards[k]!.h / 2,
        r = o.r,
        card = stats[k]!;
      return {
        id: r.id,
        i: r.i,
        j: turns.get(r.id) ?? r.i,
        band: r.band,
        name: card.name,
        t: r.t,
        count: card.count,
        lead: 'M' + lead.map((p) => f2(p[0]) + ' ' + f2(p[1])).join('L'),
        dot: { cx: f2(dot[0]), cy: f2(dot[1]) },
        bg: { x: f2(cx - hw), y: f2(cy - hh), w: f2(hw * 2), h: f2(hh * 2) },
        top: { x: f2(cx - hw + 14 * m), y: f2(cy - hh), w: f2(hw * 2 - 28 * m), h: '2' },
        nm: { cx: f2(cx), cy: f2(cy - hh + 22 * m) },
        pc: { cx: f2(cx), cy: f2(cy + 11 * m) },
        ct: { cx: f2(cx), cy: f2(cy + hh - 11 * m) },
      };
    })
    .sort((a, o) => a.j - o.j);
  return {
    id,
    size,
    viewBox: '0 0 ' + box.w + ' ' + box.h,
    cols,
    labels,
    ...(m !== 1 && { text: m }),
  };
}

const heldAt = (l: RegionLabel): { cx: number; cy: number; pts: number } => ({
  cx: +l.nm.cx,
  cy: +l.bg.y + +l.bg.h / 2,
  pts: l.lead.split('L').length,
});
