/**
 * Callout placement for the region slide's wilayat cards.
 *
 * Every card sits straight above its own column with a short straight
 * leader. Where neighbouring cards would collide, they form a group: the
 * group's cards line up in one row just above the group's columns (two
 * staggered rows if one row is too wide) and each card moves sideways only as
 * far as it has to. A card that moved off its column gets a bent leader:
 * straight up from the column, across, then up into the card.
 *
 * Cards in a group keep their columns' left-to-right order and every bent
 * leader turns on its own level chosen from that order, so leaders never cross
 * each other, never cross a column and never run under a card. Groups never
 * share horizontal space, so they can't interfere with each other either.
 */

export interface CalloutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface CalloutSpec {
  /** Horizontal limits for cards. */
  left: number;
  right: number;
  /** Highest a card may reach. */
  top: number;
  cardH: number;
  /** Space between neighbouring cards. */
  gap: number;
  /** Space between a column top and a card straight above it. */
  lift: number;
  /** Half the column width (leaders keep clear of neighbouring columns). */
  colHalf: number;
  /** Overlay area at the left edge to keep clear (e.g. the locator). */
  keep?: CalloutRect | null;
}
export interface PlacedCallout {
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Leader polyline from the column top into the card. */
  lead: [number, number][];
}
export interface CalloutPlan {
  cards: PlacedCallout[];
  /** How far the highest card row sits below `spec.top` (negative: it didn't fit). */
  slack: number;
}

const ROW_GAP = 10,
  LEAD_CLEAR = 8,
  CORNER = 16,
  LANE_TOP = 12,
  LANE_STEP = 9,
  /** Sideways steps a lone card tries (fractions of its width), smallest first. */
  SLIDES = [0.3, 0.5, 0.7, 0.9, 1.1, 1.35, 1.6];

interface Group {
  /** Indices into the x-sorted order. */
  k: number[];
  rows: number;
  /** Card centres / leader drop x, per member. */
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

/**
 * @param xs column x per callout
 * @param ys column top y per callout
 * @param bs column base y per callout
 * @param ws card width per callout
 */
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
  const columns = X.map((x, k) => ({ l: x - spec.colHalf, t: T[k]!, r: x + spec.colHalf, b: B[k]! }));

  /** Lay out a group of cards (x-sorted indices), clear of the locator corner when possible. */
  const build = (k: number[], bias = 0): Built => {
    let g =
      layoutGroup(k, X, W, spec, spec.left, bias) ??
      // Too many cards for the stage width even in two rows: let them run off the edges.
      layoutGroup(k, X, W, { ...spec, right: 1e5 }, -1e5, bias)!;
    let placed = finishGroup(g, X, T, W, spec);
    const kp = spec.keep;
    if (kp && placed.rowTop < kp.y + kp.h && placed.rowBottom > kp.y && g.lo < kp.x + kp.w) {
      // Either lift the group's row above the locator, or move it to the right
      // of it — whichever keeps fewer rows (lifting wins a tie: no squeeze).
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

  /** Do two groups get in each other's way? */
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
      // Cards or sideways leader runs over the other group's columns.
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

  /** Slide a lone card sideways at its own height until it clashes with nothing. */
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

  // One group per card to start. Clashing cards first try to step aside on
  // their own; only if that fails do they merge into a shared row.
  const groups: Built[] = X.map((_, k) => build([k]));
  for (let guard = 0; guard < n * 5; guard++) {
    let hit: [number, number] | null = null;
    for (let i = 0; i < groups.length && !hit; i++)
      for (let j = i + 1; j < groups.length && !hit; j++)
        if (clash(groups[i]!, groups[j]!)) hit = [i, j];
    if (!hit) break;
    const [i, j] = hit;
    // Late in the loop, stop sliding (it could ping-pong) and just merge.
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

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
type Seg = [number, number, number, number];
const boxOf = (c: PlacedCallout, pad: number): Box => ({
  l: c.cx - c.w / 2 - pad,
  t: c.cy - c.h / 2 - pad,
  r: c.cx + c.w / 2 + pad,
  b: c.cy + c.h / 2 + pad,
});
const overlaps = (a: Box, b: Box): boolean => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const segsOf = (pts: readonly [number, number][]): Seg[] =>
  pts.slice(1).map((p, m) => [pts[m]![0], pts[m]![1], p[0], p[1]]);
/** Axis-aligned segment vs box. */
const segHits = (s: Seg, k: Box): boolean =>
  Math.min(s[0], s[2]) < k.r &&
  Math.max(s[0], s[2]) > k.l &&
  Math.min(s[1], s[3]) < k.b &&
  Math.max(s[1], s[3]) > k.t;
/** Axis-aligned segments cross (touching ends don't count). */
function segsCross(a: Seg, b: Seg): boolean {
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

/** Horizontal layout of one group: rows, card centres, leader drop points. */
function layoutGroup(
  k: number[],
  X: readonly number[],
  W: readonly number[],
  spec: CalloutSpec,
  left: number,
  /** Sideways nudge for a lone card. */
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

  // Positions along the front row: front cards and back-row leader drops.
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
  // Back-row cards: centred over their drop where the row allows.
  const bk = k.map((_, m) => m).filter((m) => back[m]);
  if (bk.length) {
    const wl = bk.map((m) => Math.max(left + w[m]! / 2, p[m]! - w[m]! / 2 + CORNER)),
      wh = bk.map((m) => Math.min(R - w[m]! / 2, p[m]! + w[m]! / 2 - CORNER)),
      need = (j: number): number => (w[bk[j]!]! + w[bk[j + 1]!]!) / 2 + gap,
      q = bk.map((m, j) => Math.max(wl[j]!, Math.min(wh[j]!, p[m]!)));
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 1; j < q.length; j++) q[j] = Math.min(wh[j]!, Math.max(q[j]!, q[j - 1]! + need(j - 1)));
      for (let j = q.length - 2; j >= 0; j--) q[j] = Math.max(wl[j]!, Math.min(q[j]!, q[j + 1]! - need(j)));
    }
    bk.forEach((m, j) => (cx[m] = q[j]!));
  }
  // Leader drops: straight up when the column is under the card, otherwise
  // the nearest point on the card bottom (back-row drops are fixed by the chain).
  const drop = p.map((d, m) =>
    back[m] ? d : Math.max(cx[m]! - w[m]! / 2 + CORNER, Math.min(cx[m]! + w[m]! / 2 - CORNER, x[m]!)),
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

/**
 * Positions closest (least squares) to `target`, in order, with at least
 * `sep[m]` between neighbours and each within [lo, hi].
 */
function fitChain(
  target: readonly number[],
  sep: readonly number[],
  lo: readonly number[],
  hi: readonly number[],
): number[] | null {
  const n = target.length,
    cum = [0];
  sep.forEach((s, m) => cum.push(cum[m]! + s));
  // In shifted coordinates q = p - cum the constraint is just "non-decreasing":
  // pool adjacent violators.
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
  // Bounds: q[m] >= max over j<=m of (lo[j]-cum[j]); q[m] <= min over j>=m of (hi[j]-cum[j]).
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

/** Vertical placement of a group: lanes for bent leaders, then the card rows above them. */
function finishGroup(
  g: Group,
  X: readonly number[],
  T: readonly number[],
  W: readonly number[],
  spec: CalloutSpec,
  /** Optional ceiling for the lowest lane (lifts the whole group). */
  maxBottom = Infinity,
): { cards: PlacedCallout[]; rowTop: number; rowBottom: number } {
  const n = g.k.length,
    h = spec.cardH,
    x = g.k.map((j) => X[j]!),
    t = g.k.map((j) => T[j]!),
    w = g.k.map((j) => W[j]!),
    d = g.drop;
  // Right-going leaders turn top-down from left to right, left-going ones from
  // right to left: a turn never cuts across another leader.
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
  // Front row bottom: just above the group's highest column (and its lanes).
  let frontBottom = Math.min(minT - spec.lift, maxBottom) - laneBand;
  const rowsH = g.rows * h + (g.rows - 1) * ROW_GAP;
  // Report the row top it wanted (negative slack tells the caller to make room),
  // but keep the cards on stage.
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
