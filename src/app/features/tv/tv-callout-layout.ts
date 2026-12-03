import { boxOf, overlaps, segHits, segsCross, segsOf } from './tv-callout-geometry';
export interface CalloutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface CalloutSpec {
  left: number;
  right: number;
  top: number;
  cardH: number;
  gap: number;
  lift: number;
  colHalf: number;
  keep?: CalloutRect | null;
}
export interface PlacedCallout {
  cx: number;
  cy: number;
  w: number;
  h: number;
  lead: [number, number][];
}
export interface CalloutPlan {
  cards: PlacedCallout[];
  slack: number;
}
const ROW_GAP = 10,
  LEAD_CLEAR = 8,
  CORNER = 16,
  LANE_TOP = 12,
  LANE_STEP = 9,
  SLIDES = [0.3, 0.5, 0.7, 0.9, 1.1, 1.35, 1.6];
interface Group {
  k: number[];
  rows: number;
  cx: number[];
  drop: number[];
  back: boolean[];
  lo: number;
  hi: number;
}
interface Built {
  k: number[];
  cards: PlacedCallout[];
  rowTop: number;
}
export function placeCallouts(
  xs: readonly number[],
  ys: readonly number[],
  bs: readonly number[],
  ws: readonly number[],
  spec: CalloutSpec,
): CalloutPlan {
  const n = xs.length;
  if (!n) return { cards: [], slack: 0 };
  const order = xs.map((_, i) => i).sort((a, b) => xs[a]! - xs[b]! || a - b),
    X = order.map((i) => xs[i]!),
    T = order.map((i) => ys[i]!),
    B = order.map((i) => bs[i]!),
    W = order.map((i) => ws[i]!);
  const columns = X.map((x, k) => ({
    l: x - spec.colHalf,
    t: T[k]!,
    r: x + spec.colHalf,
    b: B[k]!,
  }));
  const build = (k: number[], bias = 0): Built => {
    let g =
      layoutGroup(k, X, W, spec, spec.left, bias) ??
      layoutGroup(k, X, W, { ...spec, right: 1e5 }, -1e5, bias)!;
    let placed = finishGroup(g, X, T, W, spec);
    const kp = spec.keep;
    if (kp && placed.rowTop < kp.y + kp.h && placed.rowBottom > kp.y && g.lo < kp.x + kp.w) {
      const lifted = finishGroup(g, X, T, W, spec, kp.y - spec.gap),
        moved = layoutGroup(k, X, W, spec, Math.max(spec.left, kp.x + kp.w + spec.gap), bias);
      const canLift = lifted.rowTop >= spec.top - 0.5;
      if (moved && (!canLift || moved.rows < g.rows)) {
        g = moved;
        placed = finishGroup(g, X, T, W, spec);
      } else if (canLift) placed = lifted;
    }
    return { k, cards: placed.cards, rowTop: placed.rowTop };
  };
  const clash = (a: Built, b: Built): boolean => {
    for (const [p, q] of [
      [a, b],
      [b, a],
    ] as const) {
      const rects = p.cards.map((c) => boxOf(c, spec.gap / 2)),
        segs = p.cards.flatMap((c) => segsOf(c.lead));
      for (const c of q.cards) {
        const r = boxOf(c, spec.gap / 2);
        if (rects.some((o) => overlaps(o, r))) return true;
        const lr = boxOf(c, 4);
        if (segs.some((s) => segHits(s, lr))) return true;
      }
      for (const k of q.k) {
        const col = columns[k]!;
        if (rects.some((o) => overlaps(o, col))) return true;
        if (segs.some((s) => s[1] === s[3] && segHits(s, col))) return true;
      }
      const qs = q.cards.flatMap((c) => segsOf(c.lead));
      if (segs.some((s) => qs.some((o) => segsCross(s, o)))) return true;
    }
    return false;
  };
  const slide = (gi: number): Built | null => {
    const k = groups[gi]!.k;
    if (k.length !== 1) return null;
    const w = W[k[0]!]!;
    for (const f of SLIDES)
      for (const sign of [1, -1]) {
        const b = build(k, sign * f * w);
        if (groups.every((o, oi) => oi === gi || !clash(b, o))) return b;
      }
    return null;
  };
  const groups: Built[] = X.map((_, k) => build([k]));
  for (let guard = 0; guard < n * 5; guard++) {
    let hit: [number, number] | null = null;
    for (let i = 0; i < groups.length && !hit; i++)
      for (let j = i + 1; j < groups.length && !hit; j++)
        if (clash(groups[i]!, groups[j]!)) hit = [i, j];
    if (!hit) break;
    const [i, j] = hit;
    const late = guard >= n * 3,
      si = late ? null : slide(j);
    if (si) {
      groups[j] = si;
      continue;
    }
    const sj = late ? null : slide(i);
    if (sj) {
      groups[i] = sj;
      continue;
    }
    const k = [...groups[i]!.k, ...groups[j]!.k].sort((a, b) => a - b);
    groups.splice(j, 1);
    groups.splice(i, 1, build(k));
  }
  const cards: PlacedCallout[] = new Array(n);
  let slack = Infinity;
  for (const g of groups) {
    slack = Math.min(slack, g.rowTop - spec.top);
    g.k.forEach((k, m) => (cards[order[k]!] = g.cards[m]!));
  }
  return { cards, slack };
}
function layoutGroup(
  k: number[],
  X: readonly number[],
  W: readonly number[],
  spec: CalloutSpec,
  left: number,
  bias = 0,
): Group | null {
  const n = k.length,
    x = k.map((j) => X[j]!),
    w = k.map((j) => W[j]!),
    R = spec.right,
    gap = spec.gap,
    total = w.reduce((s, v) => s + v, 0) + gap * (n - 1);
  const rows = total <= R - left ? 1 : 2;
  const back = k.map((_, m) => rows === 2 && m % 2 === 0);
  const lo = w.map((wm, m) => (back[m] ? left + CORNER : left + wm / 2)),
    hi = w.map((wm, m) => (back[m] ? R - CORNER : R - wm / 2)),
    sep: number[] = [];
  for (let m = 0; m + 1 < n; m++) {
    const a = back[m]!,
      b = back[m + 1]!;
    sep.push(!a && !b ? (w[m]! + w[m + 1]!) / 2 + gap : (a ? w[m + 1]! : w[m]!) / 2 + LEAD_CLEAR);
  }
  const p = fitChain(
    x.map((v) => v + bias),
    sep,
    lo,
    hi,
  );
  if (!p) return null;
  const cx = p.slice();
  const bk = k.map((_, m) => m).filter((m) => back[m]);
  if (bk.length) {
    const wl = bk.map((m) => Math.max(left + w[m]! / 2, p[m]! - w[m]! / 2 + CORNER)),
      wh = bk.map((m) => Math.min(R - w[m]! / 2, p[m]! + w[m]! / 2 - CORNER)),
      need = (j: number): number => (w[bk[j]!]! + w[bk[j + 1]!]!) / 2 + gap,
      q = bk.map((m, j) => Math.max(wl[j]!, Math.min(wh[j]!, p[m]!)));
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 1; j < q.length; j++)
        q[j] = Math.min(wh[j]!, Math.max(q[j]!, q[j - 1]! + need(j - 1)));
      for (let j = q.length - 2; j >= 0; j--)
        q[j] = Math.max(wl[j]!, Math.min(q[j]!, q[j + 1]! - need(j)));
    }
    bk.forEach((m, j) => (cx[m] = q[j]!));
  }
  const drop = p.map((d, m) =>
    back[m]
      ? d
      : Math.max(cx[m]! - w[m]! / 2 + CORNER, Math.min(cx[m]! + w[m]! / 2 - CORNER, x[m]!)),
  );
  const edges = cx.flatMap((c, m) => [c - w[m]! / 2, c + w[m]! / 2]);
  return {
    k,
    rows,
    cx,
    drop,
    back,
    lo: Math.min(...edges, ...x.map((v) => v - spec.colHalf)),
    hi: Math.max(...edges, ...x.map((v) => v + spec.colHalf)),
  };
}
function fitChain(
  target: readonly number[],
  sep: readonly number[],
  lo: readonly number[],
  hi: readonly number[],
): number[] | null {
  const n = target.length,
    cum = [0];
  sep.forEach((s, m) => cum.push(cum[m]! + s));
  const blocks: { sum: number; cnt: number }[] = [];
  for (let m = 0; m < n; m++) {
    blocks.push({ sum: target[m]! - cum[m]!, cnt: 1 });
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1]!,
        a = blocks[blocks.length - 2]!;
      if (a.sum / a.cnt <= b.sum / b.cnt) break;
      a.sum += b.sum;
      a.cnt += b.cnt;
      blocks.pop();
    }
  }
  const q: number[] = [];
  blocks.forEach((b) => {
    for (let c = 0; c < b.cnt; c++) q.push(b.sum / b.cnt);
  });
  let floor = -Infinity;
  for (let m = 0; m < n; m++) {
    floor = Math.max(floor, lo[m]! - cum[m]!);
    q[m] = Math.max(q[m]!, floor);
  }
  let ceil = Infinity;
  for (let m = n - 1; m >= 0; m--) {
    ceil = Math.min(ceil, hi[m]! - cum[m]!);
    q[m] = Math.min(q[m]!, ceil);
  }
  for (let m = 1; m < n; m++) if (q[m]! < q[m - 1]! - 0.01) return null;
  for (let m = 0; m < n; m++) if (q[m]! + cum[m]! < lo[m]! - 0.01) return null;
  return q.map((v, m) => v + cum[m]!);
}
function finishGroup(
  g: Group,
  X: readonly number[],
  T: readonly number[],
  W: readonly number[],
  spec: CalloutSpec,
  maxBottom = Infinity,
): { cards: PlacedCallout[]; rowTop: number; rowBottom: number } {
  const n = g.k.length,
    h = spec.cardH,
    x = g.k.map((j) => X[j]!),
    t = g.k.map((j) => T[j]!),
    w = g.k.map((j) => W[j]!),
    d = g.drop;
  const dir = d.map((v, m) => (v > x[m]! + 0.75 ? 1 : v < x[m]! - 0.75 ? -1 : 0)),
    level = d.map(() => 0);
  for (let j = 0; j < n; j++)
    if (dir[j] === 1)
      for (let i = 0; i < j; i++)
        if (dir[i] === 1 && x[j]! < d[i]!) level[j] = Math.max(level[j]!, level[i]! + 1);
  for (let i = n - 1; i >= 0; i--)
    if (dir[i] === -1)
      for (let j = i + 1; j < n; j++)
        if (dir[j] === -1 && d[j]! < x[i]!) level[i] = Math.max(level[i]!, level[j]! + 1);
  const bent = dir.some((v) => v !== 0),
    levels = bent ? Math.max(...level.filter((_, m) => dir[m] !== 0)) + 1 : 0,
    laneBand = bent ? LANE_TOP + (levels - 1) * LANE_STEP : 0,
    minT = Math.min(...t);
  let frontBottom = Math.min(minT - spec.lift, maxBottom) - laneBand;
  const rowsH = g.rows * h + (g.rows - 1) * ROW_GAP;
  const wanted = frontBottom - rowsH;
  if (maxBottom === Infinity && wanted < spec.top) frontBottom = spec.top + rowsH;
  const frontTop = frontBottom - h,
    backTop = frontTop - ROW_GAP - h,
    laneTop = frontBottom + LANE_TOP;
  const cards = g.k.map((_, m): PlacedCallout => {
    const top = g.back[m] ? backTop : frontTop,
      bottom = top + h,
      lead: [number, number][] =
        dir[m] === 0
          ? [
              [x[m]!, t[m]!],
              [x[m]!, bottom],
            ]
          : [
              [x[m]!, t[m]!],
              [x[m]!, Math.min(laneTop + level[m]! * LANE_STEP, t[m]! - 4)],
              [d[m]!, Math.min(laneTop + level[m]! * LANE_STEP, t[m]! - 4)],
              [d[m]!, bottom],
            ];
    return { cx: g.cx[m]!, cy: top + h / 2, w: w[m]!, h, lead };
  });
  return { cards, rowTop: wanted, rowBottom: frontBottom + laneBand };
}
