import { CmpCode, CmpElection, percentChange } from '../../../../domain/compare/compare';
import { RACE_FROM, RACE_TO, RaceState } from '../../../../domain/stats/hour-race';

export const HV_FROM = RACE_FROM;
export const HV_TO = RACE_TO;

export interface HvSeries {
  code: CmpCode;
  year: number;
  live: boolean;
  has: boolean;
  total: number | null;
}
export interface HvHour {
  h: number;
  state: RaceState;
  v: (number | null)[];
  cum: (number | null)[];
  lead: number | null;
  gap: number | null;
}
export interface Hourly {
  series: HvSeries[];
  hours: HvHour[];
  live: number;
  last: number;
  done: number;
  led: number[];
  top: number;
  cumTop: number;
}

const votesAt = (e: CmpElection, h: number): number =>
  e.hours.reduce((s, x) => (x.h === h ? s + x.t : s), 0);

export const byYear = (els: readonly CmpElection[]): CmpElection[] =>
  [...els].sort((a, b) => a.year - b.year);

export const HV_RECENT: readonly number[] = [2022, 2026];
const isRecent = (e: CmpElection) => HV_RECENT.includes(e.year);

export function recentOf(els: readonly CmpElection[]): readonly CmpElection[] {
  const r = els.filter(isRecent);
  return r.length ? r : els;
}

export function olderOf(els: readonly CmpElection[]): ReadonlySet<CmpCode> {
  return new Set(els.some(isRecent) ? els.filter((e) => !isRecent(e)).map((e) => e.code) : []);
}

export function liveIndex(els: readonly CmpElection[], year: number): number {
  const i = els.findIndex((e) => e.year === year);
  return i >= 0 || year > 0 ? i : els.findIndex((e) => e.code === 'MC4');
}

export function hourlyOf(els: readonly CmpElection[], live: number, clock: number): Hourly {
  const series = els.map((e, i) => ({
    code: e.code,
    year: e.year,
    live: i === live,
    has: e.has,
    total: e.has ? e.v.t : null,
  }));
  const run = els.map(() => 0);
  const led = els.map(() => 0);
  const hours: HvHour[] = [];
  let top = 1,
    cumTop = 1,
    last = -1,
    done = -1;
  for (let h = HV_FROM; h < HV_TO; h++) {
    const state: RaceState = live < 0 || clock >= h + 1 ? 'done' : clock >= h ? 'run' : 'soon';
    const v = els.map((e, i) =>
      !e.has || (i === live && state === 'soon') ? null : votesAt(e, h),
    );
    const cum = v.map((x, i) => (x === null ? null : (run[i]! += x)));
    const { lead, gap } = state === 'done' ? leadOf(v) : { lead: null, gap: null };
    if (lead !== null && lead >= 0) led[lead]!++;
    for (const x of v) top = Math.max(top, x ?? 0);
    for (const x of cum) cumTop = Math.max(cumTop, x ?? 0);
    if (state !== 'soon') last = hours.length;
    if (state === 'done') done = hours.length;
    hours.push({ h, state, v, cum, lead, gap });
  }
  return { series, hours, live, last, done, led, top, cumTop };
}

export function leadOf(v: readonly (number | null)[]): { lead: number | null; gap: number | null } {
  const xs = v
    .map((n, i) => ({ n, i }))
    .filter((x): x is { n: number; i: number } => x.n !== null)
    .sort((a, b) => b.n - a.n);
  if (xs.length < 2) return { lead: null, gap: null };
  const gap = xs[0]!.n - xs[1]!.n;
  return { lead: gap === 0 ? -1 : xs[0]!.i, gap };
}

export function axisOf(x: number): { max: number; ticks: number[] } {
  const raw = Math.max(1, x) * 1.05,
    p = 10 ** Math.floor(Math.log10(raw)),
    max = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * p >= raw)! * p;
  return { max, ticks: [0, 1, 2, 3, 4].map((k) => (max * k) / 4) };
}

export function upToDone(x: Hourly): (number | null)[] {
  return x.series.map((_, i) => (x.done < 0 ? null : (x.hours[x.done]!.cum[i] ?? null)));
}

export function liveChange(x: Hourly, i: number): number | null {
  if (x.live < 0 || i === x.live) return null;
  const at = upToDone(x);
  return percentChange(at[i] ?? null, at[x.live] ?? null);
}
