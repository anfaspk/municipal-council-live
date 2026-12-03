export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
export type Seg = [number, number, number, number];
export const boxOf = (c: { cx: number; cy: number; w: number; h: number }, pad: number): Box => ({
  l: c.cx - c.w / 2 - pad,
  t: c.cy - c.h / 2 - pad,
  r: c.cx + c.w / 2 + pad,
  b: c.cy + c.h / 2 + pad,
});
export const overlaps = (a: Box, b: Box): boolean =>
  a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
export const segsOf = (pts: readonly [number, number][]): Seg[] =>
  pts.slice(1).map((p, m) => [pts[m]![0], pts[m]![1], p[0], p[1]]);
export const segHits = (s: Seg, k: Box): boolean =>
  Math.min(s[0], s[2]) < k.r &&
  Math.max(s[0], s[2]) > k.l &&
  Math.min(s[1], s[3]) < k.b &&
  Math.max(s[1], s[3]) > k.t;
export function segsCross(a: Seg, b: Seg): boolean {
  const av = a[0] === a[2],
    bv = b[0] === b[2];
  if (av === bv) return false;
  const v = av ? a : b,
    h = av ? b : a;
  return (
    v[0] > Math.min(h[0], h[2]) + 0.5 &&
    v[0] < Math.max(h[0], h[2]) - 0.5 &&
    h[1] > Math.min(v[1], v[3]) + 0.5 &&
    h[1] < Math.max(v[1], v[3]) - 0.5
  );
}
