import { dirIso, shape } from '../../../domain/format';
import { textMixer } from '../../motion/live-text.model';
import { ph } from './ph-strings';


export interface BarItem {
  parts: readonly (number | null)[];
  color: string;
}
export interface BarGroup {
  id: string;
  label: string;
  sub?: string;
  bars: readonly BarItem[];
  tip?: string;
  mark?: boolean;
  at?: number;
}
export interface BarsSpec {
  w: number;
  h: number;
  raised: boolean;
  axis: boolean;
  max?: number | null;
  ref?: number | null;
}
export interface BarsScale {
  top: number;
  step: number;
  last: number;
  room: number;
}
export interface BarDraw {
  color: string;
  solid: string;
  hatch: string;
  side: string;
  top: string;
}
export interface BarsDraw {
  ticks: { y: number; v: number; label: string }[];
  x0: number;
  base: number;
  foot: number;
  groups: { id: string; x: number; y: number; label: string; sub: string; tip: string; mark: boolean; bars: BarDraw[] }[];
  ref: number | null;
}

const GUTTER = 46,
  FOOT = 20,
  SUB = 12,
  HEAD = 18,
  GAP = 3,
  WIDEST = 46;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function axisOf(n: number): { top: number; step: number } {
  const want = Math.max(1, n / 4),
    p = Math.pow(10, Math.floor(Math.log10(want))),
    step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= want - 1e-9) ?? 10 * p;
  return { step, top: Math.max(1, Math.ceil(n / step)) * step };
}

export function shortCount(n: number): string {
  const f = (x: number) => shape(String(r1(x)));
  if (n >= 1e6) return dirIso(ph('phM', { n: f(n / 1e6) }));
  return n >= 1000 ? dirIso(ph('phK', { n: f(n / 1000) })) : f(n);
}

const sum = (b: BarItem) => b.parts.reduce<number>((s, v) => s + (v ?? 0), 0);

export function scaleOf(groups: readonly BarGroup[], s: BarsSpec): BarsScale {
  const most = Math.max(0, ...groups.flatMap((g) => g.bars.map(sum)));
  if (!s.axis) return { top: s.max ?? (most || 1), step: 0, last: 0, room: groups.length };
  const { top, step } = axisOf(most);
  return { top, step, last: top, room: groups.length };
}

export function mixGroups(
  from: readonly BarGroup[],
  to: readonly BarGroup[],
  k: number,
): readonly BarGroup[] {
  if (k >= 1) return to;
  const was = new Map(from.map((g, i) => [g.id, { g, at: g.at ?? i }]));
  return to.map((g, i) => {
    const w = was.get(g.id),
      mixed: BarGroup = {
        ...g,
        at: w ? w.at + (i - w.at) * k : i,
        bars: g.bars.map((b, n) => ({
          color: b.color,
          parts: b.parts.map((v, p) => {
            const x = w?.g.bars[n]?.parts[p] ?? 0;
            return v === null ? null : x + (v - x) * k;
          }),
        })),
      };
    if (g.tip) mixed.tip = textMixer(w?.g.tip ?? null, g.tip)?.(k) ?? g.tip;
    return mixed;
  });
}

export function drawBars(
  groups: readonly BarGroup[],
  s: BarsSpec,
  scale: BarsScale = scaleOf(groups, s),
): BarsDraw {
  const top = scale.top,
    x0 = s.axis ? GUTTER : 0,
    foot = s.h - (groups.some((g) => g.sub) ? SUB : 0),
    base = foot - FOOT,
    room = Math.max(1, base - HEAD),
    y = (v: number) => r1(base - (Math.min(v, top) / top) * room),
    each = (s.w - x0) / Math.max(1, scale.room);
  const ticks: BarsDraw['ticks'] = [];
  if (s.axis)
    for (let v = 0; v <= scale.last + scale.step / 2; v += scale.step)
      ticks.push({ v, y: r1(base - (v / top) * room), label: shortCount(v) });
  return {
    ticks,
    x0,
    base,
    foot: foot - 4,
    ref: s.ref === null || s.ref === undefined ? null : y(s.ref),
    groups: groups.map((g, i) => {
      const n = g.bars.length,
        wide = Math.max(2, Math.min(WIDEST, (each * 0.8 - (n - 1) * GAP) / Math.max(1, n))),
        deep = s.raised ? Math.min(8, wide * 0.26) : 0,
        mid = x0 + each * ((g.at ?? i) + 0.5),
        left = mid - (n * wide + (n - 1) * GAP) / 2;
      return {
        id: g.id,
        x: r1(mid),
        y: r1(y(Math.max(0, ...g.bars.map(sum))) - deep / 2),
        label: g.label,
        sub: g.sub ?? '',
        tip: g.tip ?? '',
        mark: !!g.mark,
        bars: g.bars.map((b, k) => drawBar(b, left + k * (wide + GAP), wide - deep, deep, y, base)),
      };
    }),
  };
}

function drawBar(
  b: BarItem,
  x: number,
  w: number,
  deep: number,
  y: (v: number) => number,
  base: number,
): BarDraw {
  const a = b.parts[0] ?? 0,
    all = sum(b),
    [l, r, m, t, up] = [r1(x), r1(x + w), y(a), y(all), deep / 2],
    box = (from: number, to: number) => (from > to ? `M${l} ${from}V${to}H${r}V${from}Z` : '');
  const none = !(all > 0) || !deep;
  return {
    color: b.color,
    solid: box(base, m),
    hatch: box(m, t),
    side: none ? '' : `M${r} ${base}V${t}L${r1(x + w + deep)} ${r1(t - up)}V${r1(base - up)}Z`,
    top: none ? '' : `M${l} ${t}L${r1(x + deep)} ${r1(t - up)}H${r1(x + w + deep)}L${r} ${t}Z`,
  };
}
