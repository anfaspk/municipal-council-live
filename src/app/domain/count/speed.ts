import { CountRegionResp, CWilRow, published } from './count';

export type CountSpeed = 'fast' | 'slow' | 'final';

export function regionsSpeed(
  regions: readonly (CountRegionResp | null)[] | null | undefined,
): CountSpeed {
  if (!regions?.length || regions.some((r) => !r)) return 'fast';
  const lists = regions.map((r) => (r?.cIWL ?? []).filter(Boolean));
  return lists.every((l) => l.length && l.every(published)) ? 'final' : 'fast';
}

export function wilayatSpeed(w: CWilRow | null | undefined): CountSpeed {
  return w && published(w) ? 'final' : 'fast';
}

/* a read is due a little before its interval is up: the poll ticks at that interval, and the server clock's offset
   can move between two ticks, which would otherwise skip a whole beat */
export const SLACK = 500;

export const AHEAD = 2500;

export function isDue(lastAsked: number | undefined, every: number, now: number): boolean {
  return lastAsked === undefined || now - lastAsked >= every;
}
