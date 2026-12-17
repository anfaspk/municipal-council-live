
type P = [number, number];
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
export interface RingSpec {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cardH: number;
  gap: number;
  reach: number;
  region: Box;
  keep?: { x: number; y: number; w: number; h: number } | null;
}
export interface RingCard {
  cx: number;
  cy: number;
  w: number;
  h: number;
  lead: P[];
  dot: P;
}

const HARD = 1e6,
  SWING = Math.PI * 0.75,
  TURN = Math.PI / 60,
  PUSHES = [0, 0.6, 1.4, 2.6],
  KEEP = 220,
  HEAT = 300,
  CORNER = 14,
  OVER_BAR = 200,
  OVER_CARD = 1e5,
  SLANT = 400;

export function ringCallouts(
  cols: readonly RingColumn[],
  ws: readonly number[],
  spec: RingSpec,
): RingCard[] {
  const n = cols.length;
  if (!n) return [];
  const h = spec.cardH,
    bars: Box[] = cols.map((c) => ({
      l: c.x - c.rx - 3,
      t: c.t - c.ry - 3,
      r: c.x + c.rx + 3,
      b: c.b + c.ry,
    })),
    k = spec.keep,
    keep: Box | null = k ? { l: k.x, t: k.y, r: k.x + k.w, b: k.y + k.h } : null,
    all = bars.reduce(union, spec.region),
    cx = (all.l + all.r) / 2,
    cy = (all.t + all.b) / 2,
    A = (all.r - all.l) / 2 + spec.reach,
    B = (all.b - all.t) / 2 + spec.reach,
    theta = cols.map((c) => Math.atan2(c.t - cy, c.x - cx)),
    pad = spec.gap / 2;

  const boxAt = (i: number, phi: number, out: number): Box => {
    const w = ws[i]!,
      ux = Math.cos(phi),
      uy = Math.sin(phi),
      rho = (A * B) / Math.hypot(B * ux, A * uy),
      d = rho + out + (Math.abs(ux) * w) / 2 + (Math.abs(uy) * h) / 2,
      x = Math.max(spec.left + w / 2, Math.min(spec.right - w / 2, cx + ux * d)),
      y = Math.max(spec.top + h / 2, Math.min(spec.bottom - h / 2, cy + uy * d));
    return { l: x - w / 2, t: y - h / 2, r: x + w / 2, b: y + h / 2 };
  };
  const S: Spot[][] = cols.map((c, i) => {
    const out: Spot[] = [];
    for (let a = -SWING; a <= SWING; a += TURN)
      for (const push of PUSHES) {
        const phi = theta[i]! + a,
          box = boxAt(i, phi, push * spec.reach);
        const card = cardOf(c, i, box, bars),
          rho = (A * B) / Math.hypot(B * Math.cos(phi), A * Math.sin(phi));
        out.push({
          card,
          pad: grow(box, pad),
          wide: grow(box, 2),
          cost:
            Math.abs(a) * rho * 0.6 +
            push * spec.reach +
            0.5 * length(card.lead) +
            ownCost(card, i, bars) +
            (bars.some((b) => overlaps(box, b)) || (keep && overlaps(box, keep)) ? HARD : 0),
        });
      }
    out.sort((x, o) => x.cost - o.cost);
    return out.slice(0, KEEP);
  });
  const pair = (a: Spot, o: Spot): number =>
    (overlaps(a.pad, o.pad) ? HARD : 0) +
    (segsHit(a.card.lead, o.wide) || segsHit(o.card.lead, a.wide) ? HARD : 0) +
    (polysCross(a.card.lead, o.card.lead) ? HARD : 0);
  const pick = searchSpots(S, pair, n * 7919 + Math.round(cx + cy));
  const cards = pick.map((k, i) => S[i]![k]!.card);
  for (let round = 0; round < 2; round++)
    cards.forEach((c, i) => (cards[i] = cardOf(cols[i]!, i, boxOfCard(c, 0), bars, cards)));
  return cards;
}

interface Spot {
  card: RingCard;
  pad: Box;
  wide: Box;
  cost: number;
}

function searchSpots(
  S: readonly Spot[][],
  pair: (a: Spot, o: Spot) => number,
  seed0: number,
): number[] {
  const n = S.length,
    costOf = (pick: readonly (number | undefined)[], i: number, k: number): number => {
      let v = S[i]![k]!.cost;
      pick.forEach((q, j) => {
        if (j !== i && q !== undefined) v += pair(S[i]![k]!, S[j]![q]!);
      });
      return v;
    },
    bestFor = (pick: readonly (number | undefined)[], i: number): number => {
      let b = 0,
        v = Infinity;
      for (let k = 0; k < S[i]!.length; k++) {
        const c = costOf(pick, i, k);
        if (c < v - 1e-6) {
          v = c;
          b = k;
        }
      }
      return b;
    },
    total = (pick: readonly number[]): number =>
      pick.reduce((v, k, i) => v + costOf(pick.slice(0, i), i, k), 0),
    descend = (pick: number[]): void => {
      for (let round = 0; round < 30; round++) {
        let moved = false;
        for (let i = 0; i < n; i++) {
          const k = bestFor(pick, i);
          if (costOf(pick, i, k) < costOf(pick, i, pick[i]!) - 1e-6) {
            pick[i] = k;
            moved = true;
          }
        }
        if (!moved) break;
      }
    };
  let win: number[] = [],
    winCost = Infinity;
  const idx = S.map((_, i) => i);
  for (const order of [
    idx,
    idx.slice().reverse(),
    idx.slice().sort((a, o) => S[a]!.length - S[o]!.length),
  ]) {
    const pick: (number | undefined)[] = new Array(n);
    order.forEach((i) => (pick[i] = bestFor(pick, i)));
    descend(pick as number[]);
    const v = total(pick as number[]);
    if (v < winCost) {
      winCost = v;
      win = (pick as number[]).slice();
    }
  }
  if (winCost >= HARD / 2) {
    let seed = seed0 >>> 0;
    const rand = (): number => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = win.slice(),
      steps = 4000 + 1500 * n;
    let now = winCost;
    for (let s = 0; s < steps; s++) {
      const heat = HEAT * Math.pow(0.004, s / steps),
        i = Math.floor(rand() * n),
        k = Math.floor(rand() * S[i]!.length);
      if (k === pick[i]) continue;
      const d = costOf(pick, i, k) - costOf(pick, i, pick[i]!);
      if (d < 0 || rand() < Math.exp(-d / heat)) {
        pick[i] = k;
        now += d;
        if (now < winCost - 1e-6) {
          winCost = now;
          win = pick.slice();
        }
      }
    }
    descend(win);
  }
  return win;
}

function ownCost(card: RingCard, i: number, bars: readonly Box[]): number {
  const slant = card.lead.some(
    (p, m) => m > 0 && p[0] !== card.lead[m - 1]![0] && p[1] !== card.lead[m - 1]![1],
  );
  return (
    OVER_BAR * bars.filter((b, j) => j !== i && segsHit(card.lead, b)).length + (slant ? SLANT : 0)
  );
}

function cardOf(
  c: RingColumn,
  i: number,
  k: Box,
  bars: readonly Box[],
  others: readonly RingCard[] = [],
): RingCard {
  const leads = leadsOf(c, k),
    cost = (pts: P[]): number =>
      length(pts) +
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

const union = (a: Box, b: Box): Box => ({
  l: Math.min(a.l, b.l),
  t: Math.min(a.t, b.t),
  r: Math.max(a.r, b.r),
  b: Math.max(a.b, b.b),
});
const grow = (b: Box, p: number): Box => ({ l: b.l - p, t: b.t - p, r: b.r + p, b: b.b + p });
const overlaps = (a: Box, b: Box): boolean => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const boxOfCard = (c: RingCard, p = 2): Box => ({
  l: c.cx - c.w / 2 - p,
  t: c.cy - c.h / 2 - p,
  r: c.cx + c.w / 2 + p,
  b: c.cy + c.h / 2 + p,
});
const length = (pts: readonly P[]): number =>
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
function segsHit(pts: readonly P[], k: Box): boolean {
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
