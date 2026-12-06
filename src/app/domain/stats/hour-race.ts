import { Comparison } from '../compare/compare';

export const RACE_FROM = 7;
export const RACE_TO = 19;
export const RACE_THEN = 2022;
export const RACE_SETTLE = 2 / 60;

export interface HourVotes {
  h: number;
  v: number;
}
export type RaceWin = 'now' | 'then' | 'level';
export type RaceState = 'done' | 'run' | 'soon';
export interface RaceHour {
  h: number;
  then: number | null;
  now: number | null;
  state: RaceState;
  win: RaceWin | null;
  diff: number | null;
}
export interface Race {
  hours: RaceHour[];
  led: { now: number; then: number };
  last: RaceHour | null;
  top: number;
  known: boolean;
}

export function omanHours(ms: number): number {
  const d = new Date(ms + 4 * 3600 * 1000);
  return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
}

const votesAt = (list: readonly HourVotes[], h: number): number =>
  list.reduce((s, x) => (x.h === h ? s + x.v : s), 0);

export function raceOf(
  now: readonly HourVotes[],
  then: readonly HourVotes[] | null,
  clock: number,
): Race {
  const hours: RaceHour[] = [];
  const led = { now: 0, then: 0 };
  let last: RaceHour | null = null;
  let top = 1;
  for (let h = RACE_FROM; h < RACE_TO; h++) {
    const state: RaceState = clock >= h + 1 ? 'done' : clock >= h ? 'run' : 'soon';
    const a = then ? votesAt(then, h) : null;
    const b = state === 'soon' ? null : votesAt(now, h);
    const both = state === 'done' && a !== null && b !== null;
    const diff = both ? b - a : null;
    const win: RaceWin | null =
      diff === null ? null : diff > 0 ? 'now' : diff < 0 ? 'then' : 'level';
    const row: RaceHour = { h, then: a, now: b, state, win, diff };
    if (win === 'now') led.now++;
    else if (win === 'then') led.then++;
    if (win) last = row;
    top = Math.max(top, a ?? 0, b ?? 0);
    hours.push(row);
  }
  return { hours, led, last, top, known: then !== null };
}

export function settledHours(race: Race, clock: number): RaceHour[] {
  return race.hours.filter((x) => x.win && clock >= x.h + 1 + RACE_SETTLE);
}

export const raceChange = (x: RaceHour): number | null =>
  x.then && x.diff !== null ? (x.diff / x.then) * 100 : null;

export function thenHours(c: Comparison): HourVotes[] {
  const e =
    c.elections.find((x) => x.year === RACE_THEN) ?? c.elections.find((x) => x.code === 'MC3');
  return e && e.has ? e.hours.map((x) => ({ h: x.h, v: x.t })) : [];
}
