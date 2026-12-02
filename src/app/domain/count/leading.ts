import { CCand, countRace, CWil } from './count';

const TIGHT = 0.015;
const MINUTE = 60 * 1000;
export const GAIN_WINDOW = 10 * MINUTE;
const READING_GAP = GAIN_WINDOW / 40;

export interface Race {
  sorted: CCand[];
  seats: number;
  top: CCand[];
  tied: CCand[];
  chaser: CCand | null;
  gap: number;
  rel: number;
  tight: boolean;
  counted: number | null;
}

export function raceOf(w: CWil): Race | null {
  if (!w.cands.length) return null;
  const r = countRace(w),
    seats = Math.max(0, w.seats),
    tie = r.tied.length > 0,
    rel = tie ? 0 : r.chaser && w.counted ? r.gap / w.counted : 1;
  return {
    sorted: r.sorted,
    seats,
    top: r.top,
    tied: r.tied,
    chaser: r.chaser,
    gap: r.gap,
    rel,
    tight: tie || (!w.drawn && !!r.chaser && rel < TIGHT),
    counted: w.cast ? (w.counted / w.cast) * 100 : null,
  };
}

export interface Gain {
  n: number;
  min: number;
  pts: readonly (readonly [number, number])[];
}

export class VoteHistory {
  private readonly h = new Map<string, [number, number][]>();

  record(w: CWil, t: number): void {
    w.cands.forEach((c) => {
      const k = w.id + ':' + c.id;
      let h = this.h.get(k);
      if (!h) this.h.set(k, (h = []));
      const last = h[h.length - 1],
        before = h[h.length - 2];
      if (last && t - last[0] > GAIN_WINDOW) h.length = 0;
      else if (last && (last[0] === t || (before && last[0] - before[0] < READING_GAP))) h.pop();
      h.push([t, c.v]);
      while (h.length > 2 && h[1]![0] <= t - GAIN_WINDOW) h.shift();
    });
  }

  gain(w: CWil, c: CCand): Gain | null {
    const h = this.h.get(w.id + ':' + c.id);
    if (!h || h.length < 2) return null;
    const first = h[0]!,
      last = h[h.length - 1]!,
      span = last[0] - first[0];
    if (span < MINUTE) return null;
    return { n: c.v - first[1], min: Math.round(span / MINUTE), pts: h };
  }
}
