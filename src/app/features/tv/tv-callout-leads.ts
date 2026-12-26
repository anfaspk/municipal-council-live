
export type P = [number, number];
export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
export interface RingColumn {
  x: number;
  t: number;
  b: number;
  rx: number;
  ry: number;
}
export interface RingCard {
  cx: number;
  cy: number;
  w: number;
  h: number;
  lead: P[];
  dot: P;
}

const CORNER = 14,
  OVER_CARD = 1e5,
  RESHAPE = 60;
export const OVER_BAR = 200;

export function cardOf(
  c: RingColumn,
  i: number,
  k: Box,
  bars: readonly Box[],
  others: readonly RingCard[] = [],
  had = 0,
): RingCard {
  const leads = leadsOf(c, k),
    cost = (pts: P[]): number =>
      length(pts) +
      (had && pts.length !== had ? RESHAPE : 0) +
      OVER_BAR * bars.filter((b, j) => j !== i && segsHit(pts, b)).length +
      OVER_CARD *
        others.filter((o, j) => j !== i && (segsHit(pts, boxOfCard(o)) || polysCross(pts, o.lead)))
          .length,
    lead = leads.reduce((a, o) => (cost(o) < cost(a) ? o : a));
  return {
    cx: (k.l + k.r) / 2,
    cy: (k.t + k.b) / 2,
    w: k.r - k.l,
    h: k.b - k.t,
    lead,
    dot: lead[lead.length - 1]!,
  };
}

export function leadsOf(c: RingColumn, k: Box): P[][] {
  const r = Math.min(CORNER, (k.b - k.t) / 2, (k.r - k.l) / 2),
    side = (k.l + k.r) / 2 < c.x ? -1 : 1,
    sx = c.x + side * c.rx,
    lo = c.t,
    hi = c.b - 6,
    capTop = c.t - c.ry,
    edgeX = side < 0 ? k.r : k.l,
    beside = side < 0 ? k.r <= sx - 4 : k.l >= sx + 4,
    above = k.b <= capTop - 4,
    below = k.t >= c.b + 4,
    midY = (k.t + k.b) / 2,
    xs = Math.max(k.l + r, Math.min(k.r - r, c.x)),
    over = Math.abs(xs - c.x) <= c.rx * 0.6,
    clear = Math.abs(xs - c.x) >= c.rx + 4,
    xSide = c.x + Math.sign(xs - c.x) * c.rx,
    out: P[][] = [];
  if (beside) {
    const y = Math.max(lo, k.t + r);
    if (y <= Math.min(hi, k.b - r))
      out.push([
        [edgeX, y],
        [sx, y],
      ]);
    if (midY < capTop)
      out.push([
        [edgeX, midY],
        [c.x, midY],
        [c.x, capTop],
      ]);
    if (midY > c.b)
      out.push([
        [edgeX, midY],
        [c.x, midY],
        [c.x, c.b],
      ]);
  }
  if (above && over)
    out.push([
      [xs, k.b],
      [xs, capTop],
    ]);
  if (below && over)
    out.push([
      [xs, k.t],
      [xs, c.b],
    ]);
  if (clear && k.b < lo)
    out.push([
      [xs, k.b],
      [xs, lo],
      [xSide, lo],
    ]);
  if (clear && k.t > hi)
    out.push([
      [xs, k.t],
      [xs, hi],
      [xSide, hi],
    ]);
  if (!out.length) {
    const y = Math.max(capTop, Math.min(hi, midY)),
      p: P = [Math.max(k.l, Math.min(k.r, c.x)), Math.max(k.t, Math.min(k.b, y))],
      onCol = Math.max(lo, Math.min(hi, p[1]));
    out.push([p, Math.abs(p[0] - c.x) > c.rx ? [sx, onCol] : [c.x, p[1] < c.t ? capTop : onCol]]);
  }
  return out;
}

export const union = (a: Box, b: Box): Box => ({
  l: Math.min(a.l, b.l),
  t: Math.min(a.t, b.t),
  r: Math.max(a.r, b.r),
  b: Math.max(a.b, b.b),
});
export const grow = (b: Box, p: number): Box => ({
  l: b.l - p,
  t: b.t - p,
  r: b.r + p,
  b: b.b + p,
});
export const overlaps = (a: Box, b: Box): boolean =>
  a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
export const boxOfCard = (c: RingCard, p = 2): Box => ({
  l: c.cx - c.w / 2 - p,
  t: c.cy - c.h / 2 - p,
  r: c.cx + c.w / 2 + p,
  b: c.cy + c.h / 2 + p,
});
export const length = (pts: readonly P[]): number =>
  pts.slice(1).reduce((v, p, m) => v + Math.hypot(p[0] - pts[m]![0], p[1] - pts[m]![1]), 0);

export function polysCross(a: readonly P[], b: readonly P[]): boolean {
  for (let i = 1; i < a.length; i++)
    for (let j = 1; j < b.length; j++)
      if (segsCross(a[i - 1]!, a[i]!, b[j - 1]!, b[j]!)) return true;
  return false;
}
export function segsCross(a0: P, a1: P, b0: P, b1: P): boolean {
  const o = (p: P, q: P, r: P): number =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(b0, b1, a0) * o(b0, b1, a1) < 0 && o(a0, a1, b0) * o(a0, a1, b1) < 0;
}
export function segsHit(pts: readonly P[], k: Box): boolean {
  return pts.slice(1).some((q, m) => {
    const [x0, y0] = pts[m]!,
      dx = q[0] - x0,
      dy = q[1] - y0;
    let a = 0,
      z = 1;
    for (const [p, d] of [
      [-dx, x0 - k.l],
      [dx, k.r - x0],
      [-dy, y0 - k.t],
      [dy, k.b - y0],
    ] as const) {
      if (p === 0) {
        if (d <= 0) return false;
      } else if (p < 0) a = Math.max(a, d / p);
      else z = Math.min(z, d / p);
      if (a >= z) return false;
    }
    return true;
  });
}
