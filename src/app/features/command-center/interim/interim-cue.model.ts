import { digits } from '../../../domain/format';
import { InterimPhase, timeLeft } from '../../../domain/interim/interim';

export const CUE_LEAD = 5 * 60_000;
export const CUE_URGENT = 10_000;

export type CueKind = 'interim' | 'count';
export const countCueOn = (left: number | null): boolean => left !== null && left <= CUE_LEAD;

export type Cue = 'off' | 'count' | 'open';
export function cueOf(phase: InterimPhase, left: number | null): Cue {
  if (phase === 'open') return 'open';
  return phase === 'soon' && left !== null && left <= CUE_LEAD ? 'count' : 'off';
}

export const CUE_FETCH = 30_000;
export function cueFetchIn(from: number | null, to: number | null, now: number): number | null {
  if (from === null || (to !== null && (to <= from || now >= to))) return null;
  return Math.max(0, from - CUE_LEAD - CUE_FETCH - now);
}

export function countFetchIn(start: number | null, now: number): number | null {
  return start === null || now >= start ? null : Math.max(0, start - CUE_LEAD - CUE_FETCH - now);
}
export const sooner = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : Math.min(a, b);
export interface CueClock {
  phase(): string;
  closed(): boolean;
  counting(): boolean;
  interimFrom(): number | null;
  interimTo(): number | null;
  countingStart(): number | null;
  now(): number;
}
export function cueWait(c: CueClock): number | null {
  if (c.phase() !== 'live' || c.counting()) return null;
  const win = c.closed() ? null : cueFetchIn(c.interimFrom(), c.interimTo(), c.now());
  return sooner(win, countFetchIn(c.countingStart(), c.now()));
}

export const cueRing = (left: number | null): number =>
  left === null ? 0 : Math.min(1, Math.max(0, left / CUE_LEAD));
export const cueSecs = (left: number | null): number =>
  left === null ? 0 : Math.max(0, Math.ceil(left / 1000));
export const cueClock = (left: number | null): string => {
  const s = cueSecs(left);
  return s >= 60 ? timeLeft(s * 1000) : digits(s);
};
export const cueUrgent = (left: number | null): boolean => left !== null && left <= CUE_URGENT;
