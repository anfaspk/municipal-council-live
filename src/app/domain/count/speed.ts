import { CountOverallResp, CountRegionResp, CWilRow } from './count';

export type CountSpeed = 'fast' | 'slow' | 'final';

const is = (v: string | null | undefined, want: string): boolean =>
  (v || '').toLowerCase().replace(/[\s_-]/g, '') === want;

export function overallSpeed(o: CountOverallResp | null | undefined): CountSpeed {
  if (!o) return 'fast';
  const l = (o.cIRL ?? []).filter(Boolean);
  if (!l.length) return 'slow';
  if (l.some((g) => (g.c?.t ?? 0) < (g.v?.t ?? 0))) return 'fast';
  return l.every((g) => (g.v?.t ?? 0) > 0) ? 'final' : 'slow';
}

export function regionSpeed(r: CountRegionResp | null | undefined): CountSpeed {
  if (!r) return 'fast';
  const l = (r?.cIWL ?? []).filter(Boolean);
  if (l.some((w) => is(w.cS, 'started'))) return 'fast';
  return l.length && l.every((w) => is(w.rS, 'published')) ? 'final' : 'slow';
}

const TIE_MOVING = ['conflictready', 'notificationaccepted', 'resolveready'];

export function wilayatSpeed(w: CWilRow | null | undefined): CountSpeed {
  if (!w) return 'fast';
  if (is(w.rS, 'published')) return 'final';
  if (is(w.cS, 'started') || TIE_MOVING.some((s) => is(w.cFRS, s))) return 'fast';
  return 'slow';
}

export const MIN_BEAT = 1000;
export function spreadBeat(slowMs: number, govs: number): number {
  return Math.max(MIN_BEAT, slowMs / Math.max(1, govs));
}

export function isDue(lastAsked: number | undefined, every: number, now: number): boolean {
  return lastAsked === undefined || now - lastAsked >= every;
}
