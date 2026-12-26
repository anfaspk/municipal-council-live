
import {
  Box,
  boxOfCard,
  cardOf,
  grow,
  length,
  OVER_BAR,
  overlaps,
  polysCross,
  RingCard,
  RingColumn,
  segsHit,
  union,
} from './tv-callout-leads';
export { leadsOf, polysCross, segsCross } from './tv-callout-leads';
export type { Box, RingCard, RingColumn } from './tv-callout-leads';

export interface RingSpec {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cardH: number;
  gap: number;
  reach: number;
  region: Box;
}
const HARD = 1e6,
  SWING = Math.PI * 0.75,
  TURN = Math.PI / 60,
  PUSHES = [0, 0.6, 1.4, 2.6],
  KEEP = 220,
  HEAT = 300,
  SLANT = 400;

const barOf = (c: RingColumn): Box => ({
  l: c.x - c.rx - 3,
  t: c.t - c.ry - 3,
  r: c.x + c.rx + 3,
  b: c.b + c.ry,
});

export function heldCallouts(
  cols: readonly RingColumn[],
  ws: readonly number[],
  was: readonly { cx: number; cy: number; pts: number }[],
  spec: RingSpec,
): RingCard[] | null {
  const bars = cols.map(barOf),
    boxes = was.map((o, i): Box => {
      const w = ws[i]! / 2,
        h = spec.cardH / 2;
      return { l: o.cx - w, t: o.cy - h, r: o.cx + w, b: o.cy + h };
    });
  if (
    boxes.some(
      (b, i) => bars.some((o) => overlaps(b, o)) || boxes.some((o, j) => j > i && overlaps(b, o)),
    )
  )
    return null;
  let cards = cols.map((c, i) => cardOf(c, i, boxes[i]!, bars, [], was[i]!.pts));
  for (let round = 0; round < 2; round++)
    cards = cards.map((_, i) => cardOf(cols[i]!, i, boxes[i]!, bars, cards, was[i]!.pts));
  const clash = cards.some((c, i) =>
    cards.some(
      (o, j) => j !== i && (polysCross(c.lead, o.lead) || segsHit(c.lead, boxOfCard(o, 0))),
    ),
  );
  return clash ? null : cards;
}

export function ringCallouts(
  cols: readonly RingColumn[],
  ws: readonly number[],
  spec: RingSpec,
): RingCard[] {
  const n = cols.length;
  if (!n) return [];
  const h = spec.cardH,
    bars = cols.map(barOf),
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
            (bars.some((b) => overlaps(box, b)) ? HARD : 0),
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
