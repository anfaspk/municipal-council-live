import { Size, ViewBox } from '../../../domain/geo/projection';
import type { MapViewBox } from './oman-map.model';


const RHO = 1.2;
const R2 = RHO * RHO;

export type CameraPath = (out: MapViewBox, k: number) => void;

export function cameraPath(from: ViewBox, to: ViewBox, host: Size): CameraPath {
  const a: MapViewBox = [...from],
    b: MapViewBox = [...to],
    shape = host.width && host.height ? host.width / host.height : a[2] / a[3],
    seen = (v: ViewBox) => Math.max(v[2], v[3] * shape),
    x0 = a[0] + a[2] / 2,
    y0 = a[1] + a[3] / 2,
    dx = b[0] + b[2] / 2 - x0,
    dy = b[1] + b[3] / 2 - y0,
    w0 = seen(a),
    w1 = seen(b),
    d = Math.hypot(dx, dy);
  let len: number, pan: (s: number) => number, wide: (s: number) => number;
  if (d < 1e-3) {
    const way = Math.log(w1 / w0) / RHO;
    len = 1;
    pan = (s) => s;
    wide = (s) => w0 * Math.exp(RHO * way * s);
  } else {
    const turn = (w: number, sign: number) => {
        const q = (w1 * w1 - w0 * w0 + sign * R2 * R2 * d * d) / (2 * w * R2 * d);
        return Math.log(Math.sqrt(q * q + 1) - q);
      },
      r0 = turn(w0, 1),
      r1 = turn(w1, -1),
      cosh0 = Math.cosh(r0);
    len = (r1 - r0) / RHO;
    pan = (s) => (w0 / (R2 * d)) * (cosh0 * Math.tanh(RHO * s + r0) - Math.sinh(r0));
    wide = (s) => (w0 * cosh0) / Math.cosh(RHO * s + r0);
  }
  return (out, k) => {
    if (k <= 0 || k >= 1) {
      const end = k <= 0 ? a : b;
      for (let i = 0; i < 4; i++) out[i] = end[i]!;
      return;
    }
    const s = k * len,
      p = pan(s),
      w = wide(s),
      h = w / shape;
    out[0] = x0 + dx * p - w / 2;
    out[1] = y0 + dy * p - h / 2;
    out[2] = w;
    out[3] = h;
  };
}

export function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, u: number) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (t) => {
    if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 18; i++) {
      const u = (lo + hi) / 2;
      if (at(x1, x2, u) < t) lo = u;
      else hi = u;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
export const easeCamera = bezier(0.4, 0, 0.12, 1);
