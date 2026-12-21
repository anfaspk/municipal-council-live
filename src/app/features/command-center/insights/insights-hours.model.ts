import { t } from '../../../core/i18n/i18n';
import { fmt, hourStr, hourTick, pct } from '../../../domain/format';
import { Race, RACE_THEN, raceChange, RaceHour } from '../../../domain/stats/hour-race';

export interface HrsCol {
  h: number;
  ka: number;
  kb: number;
  state: RaceHour['state'];
  win: RaceHour['win'];
  tick: string;
  aria: string;
}
export interface HrsView {
  cols: HrsCol[];
  led: string;
  note: string;
  last: number;
}
export interface HrsRead {
  range: string;
  then: string;
  now: string;
  say: string;
  tone: 'now' | 'then' | 'level' | 'run' | 'soon';
}

export const signedPct = (x: number): string => (x < 0 ? '-' : '+') + pct(Math.abs(x));
const count = (n: number | null) => (n === null ? '—' : fmt(n));
const range = (h: number) => t('ixHrsHour', { a: hourStr(h), b: hourStr(h + 1) });

export function hrsView(race: Race, yNow: number): HrsView {
  const top = race.top;
  const cols = race.hours.map((x, i) => ({
    h: x.h,
    ka: (x.then ?? 0) / top,
    kb: (x.now ?? 0) / top,
    state: x.state,
    win: x.win,
    tick: i % 2 === 0 ? hourTick(x.h) : '',
    aria: t('ixHrsAria', {
      a: range(x.h),
      o: RACE_THEN,
      x: count(x.then),
      y: yNow,
      z: count(x.now),
    }),
  }));
  let last = -1;
  race.hours.forEach((x, i) => {
    if (x.state !== 'soon') last = i;
  });
  const note = !race.known
    ? t('ixHrsWait', { o: RACE_THEN })
    : race.hours.every((x) => !x.then)
      ? t('ixHrsNone', { o: RACE_THEN })
      : '';
  return {
    cols,
    led: t('ixHrsLed', { y: yNow, a: race.led.now, o: RACE_THEN, b: race.led.then }),
    note,
    last,
  };
}

export function hrsRead(x: RaceHour, yNow: number): HrsRead {
  const base = { range: range(x.h), then: count(x.then), now: count(x.now) };
  if (x.state === 'soon') return { ...base, say: t('ixHrsSoon'), tone: 'soon' };
  if (x.state === 'run') {
    const left = (x.then ?? 0) - (x.now ?? 0);
    const say =
      x.then === null
        ? ''
        : left > 0
          ? t('ixHrsRun', { n: fmt(left), o: RACE_THEN })
          : t('ixHrsPast', { n: fmt(-left), o: RACE_THEN });
    return { ...base, say, tone: 'run' };
  }
  return { ...base, say: verdict(x, yNow), tone: x.win ?? 'soon' };
}

export function verdict(x: RaceHour, yNow: number): string {
  if (!x.win || x.diff === null) return '';
  if (x.win === 'level') return t('ixHrsLevel');
  const ch = raceChange(x);
  return (
    t('ixHrsWin', { y: x.win === 'now' ? yNow : RACE_THEN, n: fmt(Math.abs(x.diff)) }) +
    (ch === null ? '' : ' (' + signedPct(ch) + ')')
  );
}
