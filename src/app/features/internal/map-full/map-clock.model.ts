
export type ClockPhase = 'wait' | 'before' | 'open' | 'closed';

export interface VotingClock {
  phase: ClockPhase;
  secs: number;
  done: number;
}

export function votingClock(start: number | null, end: number | null, now: number): VotingClock {
  if (start === null) return { phase: 'wait', secs: 0, done: 0 };
  if (now < start) return { phase: 'before', secs: Math.ceil((start - now) / 1000), done: 0 };
  if (end === null) return { phase: 'open', secs: 0, done: 0 };
  if (now >= end) return { phase: 'closed', secs: 0, done: 1 };
  const span = end - start;
  return {
    phase: 'open',
    secs: Math.ceil((end - now) / 1000),
    done: span > 0 ? Math.min(1, Math.max(0, (now - start) / span)) : 0,
  };
}

export function hmsOf(secs: number): { h: number; m: number; s: number } {
  const t = Math.max(0, Math.floor(secs));
  return { h: Math.floor(t / 3600), m: Math.floor(t / 60) % 60, s: t % 60 };
}

export function dhmsOf(secs: number): { d: number; h: number; m: number; s: number } {
  const p = hmsOf(secs);
  return { d: Math.floor(p.h / 24), h: p.h % 24, m: p.m, s: p.s };
}

export function omanHms(ms: number): { h: number; m: number; s: number } {
  const o = new Date(ms + 4 * 3600 * 1000);
  return { h: o.getUTCHours(), m: o.getUTCMinutes(), s: o.getUTCSeconds() };
}
