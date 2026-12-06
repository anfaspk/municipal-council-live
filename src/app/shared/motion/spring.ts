export interface Spring {
  w0: number;
  zeta: number;
}
export const GLIDE: Spring = { w0: 9, zeta: 0.82 };

export interface Axis {
  x: number;
  v: number;
}

export function springAt(s: Spring, a: Axis, t: number): Axis {
  const { w0, zeta } = s,
    e = Math.exp(-zeta * w0 * t);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta),
      b = (a.v + zeta * w0 * a.x) / wd,
      c = Math.cos(wd * t),
      sn = Math.sin(wd * t);
    return {
      x: e * (a.x * c + b * sn),
      v: e * ((b * wd - zeta * w0 * a.x) * c - (a.x * wd + zeta * w0 * b) * sn),
    };
  }
  const b = a.v + w0 * a.x;
  return { x: e * (a.x + b * t), v: e * (b - w0 * (a.x + b * t)) };
}

export function settleMs(s: Spring, ax: Axis, ay: Axis, min = 380, max = 1600): number {
  const amp = (a: Axis) => {
    const wd = s.zeta < 1 ? s.w0 * Math.sqrt(1 - s.zeta * s.zeta) : s.w0;
    return Math.abs(a.x) + Math.abs((a.v + s.zeta * s.w0 * a.x) / wd);
  };
  const peak = Math.max(amp(ax), amp(ay));
  if (peak <= 0.5) return min;
  const t = (Math.log(peak / 0.5) / (s.zeta * s.w0)) * 1000;
  return Math.round(Math.min(max, Math.max(min, t)));
}

export interface GlideFrame {
  [prop: string]: string | number | undefined;
  offset: number;
  transform: string;
  opacity?: number;
}

export interface GlideOpts {
  from?: number;
  lift?: number;
  fade?: number;
}

export function scaleAt(p: number, o: GlideOpts): number {
  const back = 1 - Math.min(1, p / 0.6),
    swell = Math.sin(Math.PI * Math.min(1, p / 0.75));
  return 1 + ((o.from ?? 1) - 1) * back * back + (o.lift ?? 0) * swell;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function glideFrames(
  s: Spring,
  ax: Axis,
  ay: Axis,
  ms: number,
  o: GlideOpts = {},
): GlideFrame[] {
  const n = Math.max(12, Math.min(72, Math.round(ms / 16.7))),
    frames: GlideFrame[] = [];
  for (let i = 0; i <= n; i++) {
    const p = i / n,
      t = (p * ms) / 1000,
      last = i === n,
      x = last ? 0 : r2(springAt(s, ax, t).x),
      y = last ? 0 : r2(springAt(s, ay, t).x),
      k = last ? 1 : r2(scaleAt(p, o) * 10000) / 10000;
    const f: GlideFrame = {
      offset: r2(p * 10000) / 10000,
      transform: `translate(${x}px,${y}px) scale(${k})`,
    };
    if (o.fade !== undefined) f.opacity = r2(o.fade + (1 - o.fade) * Math.min(1, p / 0.35));
    frames.push(f);
  }
  return frames;
}
