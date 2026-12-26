export const TV_LIVE_MS = 1500;
const CURVE = [0.33, 0, 0.1, 1] as const;
export const TV_LIVE_CSS = 'cubic-bezier(' + CURVE.join(', ') + ')';
const [X1, Y1, X2, Y2] = CURVE;
const at = (a: number, b: number, s: number): number =>
  3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
export function tvLiveEase(t: number): number {
  if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(X1, X2, mid) < t) lo = mid;
    else hi = mid;
  }
  return at(Y1, Y2, (lo + hi) / 2);
}
