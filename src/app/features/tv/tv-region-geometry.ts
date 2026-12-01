import { uid } from '../../shared/ui/uid';
import { GEO } from '../../domain/geo/geo.data';
import { Gov } from '../../domain/stats/stats';
import { Band, band } from '../../domain/stats/turnout';
import { fmt } from '../../domain/format';
import {
  Pt,
  f2,
  geoRings,
  geoBox,
  geoPts,
  lifts,
  Lift,
  Ping,
  Rect,
  Ellipse,
  Spot,
  TvBox,
} from './tv-geometry-primitives';
import { CalloutSpec, placeCallouts } from './tv-callout-layout';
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
  i: number;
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
  i: number;
  band: Band;
  name: string;
  t: number;
  count: string;
  lead: string | null;
  bg: Rect;
  top: Rect;
  nm: Spot;
  pc: Spot;
  ct: Spot;
}
export interface RegionColumns {
  id: string;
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
  dots: Ping[];
  dot: { ring: string; ringSw: string; core: string };
  grid: Rect;
  scan: Rect & { sy: string };
  pattern: { step: string; d: string; sw: string };
  blur: string;
  traceSw: string;
  cometSw: string;
  pin: Spot & { r: string; sw: string; core: string };
  shock: (Spot & { r: string; sw: string }) | null;
  columns: RegionColumns | null;
}

export const STAGE_W = 727,
  STAGE_H = 732;
const COLUMN_MAX = 140,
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
const fitOf = (box: TvBox): { s: number; m: number } => ({
  s: Math.min(box.w / STAGE_W, box.h / STAGE_H),
  m: Math.max(1, box.text / LABEL_TEXT),
});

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
    room = box.labels === false || !wil.length ? undefined : labelRoom(id, ids, box, by),
    { shape, points } = regionBase(id, ids, box, room);
  return {
    ...shape,
    columns: points.length
      ? regionColumns(
          points.map((p) => ({ at: p.at, r: by.get(p.id)! })),
          box,
        )
      : null,
  };
}

function cardOf(r: WilayatStat, m: number): { w: number; count: string } {
  const count = fmt(r.voted) + ' / ' + fmt(r.reg);
  return {
    count,
    w: (Math.max(r.name.length * 7.5, 80, count.length * 6.9) + 24) * m,
  };
}

function calloutSpec(box: TvBox, m: number, colHalf: number): CalloutSpec {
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
const defaultRoom = (box: TvBox): number => {
  const fit = fitOf(box);
  return box.labels === false ? 0 : COLUMN_MAX * fit.s + (HEADROOM - COLUMN_MAX) * fit.m;
};

/**
 * Headroom above the map. Normally the default; grows only when a crowded
 * group of cards needs more room above its columns. Sized for 100% turnout so
 * the map doesn't move when the numbers refresh.
 */
function labelRoom(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox,
  by: ReadonlyMap<number, WilayatStat>,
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

/** Map projection for a region with `room` px of headroom above it. */
function regionFrame(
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

export function regionBase(
  id: string,
  ids: ReadonlySet<number>,
  box: TvBox = REGION_STAGE,
  room: number = defaultRoom(box),
): { shape: RegionShape; points: RegionPoint[] } {
  const W = box.w,
    H = box.h;
  const { geo, r0, g0, px } = regionFrame(id, ids, box, room);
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
  const c = px(g0.c),
    rs = geoRings(d),
    b = geoBox(rs),
    w = b[2] - b[0],
    h = b[3] - b[1],
    s = Math.max(w, h);
  const step = s / 26,
    sw = s * 0.0042;
  const dots = geoPts(rs, b, 16).map((p, i): Ping => ({
    cx: f2(p[0]),
    cy: f2(p[1]),
    d: (1.6 + i * 0.09).toFixed(2) + 's',
    p: (2.2 + (i % 5) * 0.45).toFixed(2) + 's',
  }));
  const shape: RegionShape = {
    id: uid('tvs'),
    viewBox: [0, 0, W, H].map(f2).join(' '),
    d,
    ext: lifts(9, s * 0.045),
    dots,
    dot: { ring: f2(s * 0.022), ringSw: f2(sw * 0.7), core: f2(s * 0.0065) },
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
    pin: { cx: f2(c[0]), cy: f2(c[1]), r: f2(s * 0.05), sw: f2(sw), core: f2(s * 0.014) },
    shock: geo.length
      ? { cx: f2((b[0] + b[2]) / 2), cy: f2((b[1] + b[3]) / 2), r: f2(s * 0.62), sw: f2(sw * 1.4) }
      : null,
    columns: null,
  };
  return { shape, points: geo.map((x) => ({ id: x.i, at: px(x.c) })) };
}

function regionColumns(pts: { at: Pt; r: WilayatStat }[], box: TvBox): RegionColumns {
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
  const cols = cl
    .slice()
    .sort((a, o) => a.Y - o.Y)
    .map(({ r, X, Y, h, T }): RegionColumn => ({
      i: r.i,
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
  if (box.labels === false)
    return { id: uid('tvk'), viewBox: '0 0 ' + box.w + ' ' + box.h, cols, labels: [] };
  // Each card sits straight above its column; only crowded neighbours step
  // aside, with a leader that bends up-across-up (see tv-callout-layout.ts).
  const lab = cl.map((o) => ({ o, ...cardOf(o.r, m) }));
  const { cards } = placeCallouts(
    cl.map((o) => o.X),
    cl.map((o) => o.T - ry),
    cl.map((o) => o.Y),
    lab.map((L) => L.w),
    calloutSpec(box, m, cw),
  );
  const labels = lab
    .map((L, k): RegionLabel => {
      const { cx, cy, lead } = cards[k]!,
        hw = L.w / 2,
        hh = cards[k]!.h / 2,
        r = L.o.r;
      return {
        i: r.i,
        band: r.band,
        name: r.name,
        t: r.t,
        count: L.count,
        lead: lead.length > 1 ? 'M' + lead.map((p) => f2(p[0]) + ' ' + f2(p[1])).join('L') : null,
        bg: { x: f2(cx - hw), y: f2(cy - hh), w: f2(hw * 2), h: f2(hh * 2) },
        top: { x: f2(cx - hw + 14 * m), y: f2(cy - hh), w: f2(hw * 2 - 28 * m), h: '2' },
        nm: { cx: f2(cx), cy: f2(cy - hh + 22 * m) },
        pc: { cx: f2(cx), cy: f2(cy + 11 * m) },
        ct: { cx: f2(cx), cy: f2(cy + hh - 11 * m) },
      };
    })
    .sort((a, o) => a.i - o.i);
  return {
    id: uid('tvk'),
    viewBox: '0 0 ' + box.w + ' ' + box.h,
    cols,
    labels,
    ...(m !== 1 && { text: m }),
  };
}
