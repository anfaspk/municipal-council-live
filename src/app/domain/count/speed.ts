import { CountRegionResp, CWilRow } from './count';

export type CountSpeed = 'fast' | 'slow' | 'final';

const is = (v: string | null | undefined, want: string): boolean =>
  (v || '').toLowerCase().replace(/[\s_-]/g, '') === want;

const TIE_MOVING = ['conflictready', 'notificationaccepted', 'resolveready'];
const moving = (w: CWilRow): boolean =>
  is(w.cS, 'started') || TIE_MOVING.some((s) => is(w.cFRS, s));

/* counting/region/overall's pace (frontend guide section 8), from its last answer: fast (cRS) while any wilayat is
   counting or a tie is moving, final once every governorate lists its wilayat and every one is published, else slow */
export function regionsSpeed(
  regions: readonly (CountRegionResp | null)[] | null | undefined,
): CountSpeed {
  if (!regions || regions.some((r) => !r)) return 'fast';
  const lists = regions.map((r) => (r?.cIWL ?? []).filter(Boolean)),
    rows = lists.flat();
  if (rows.some(moving)) return 'fast';
  return lists.length && lists.every((l) => l.length) && rows.every((w) => is(w.rS, 'published'))
    ? 'final'
    : 'slow';
}

export function wilayatSpeed(w: CWilRow | null | undefined): CountSpeed {
  if (!w) return 'fast';
  if (is(w.rS, 'published')) return 'final';
  return moving(w) ? 'fast' : 'slow';
}

/* a read is due a little before its interval is up: the poll ticks at that interval, and the server clock's offset
   can move between two ticks, which would otherwise skip a whole beat */
export const SLACK = 500;

export const AHEAD = 2500;

export function isDue(lastAsked: number | undefined, every: number, now: number): boolean {
  return lastAsked === undefined || now - lastAsked >= every;
}
