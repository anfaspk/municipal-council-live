import {
  AGE_BANDS,
  agePart,
  change,
  CmpCode,
  CmpElection,
  curveOf,
  hourAxis,
  notVotedOf,
  peakHour,
  percentChange,
  share,
  turnoutOf,
  voteGrowth,
} from '../../domain/compare/compare';
import { digits, hourStr, stampStr } from '../../domain/format';
import { stampOf } from '../../domain/stats/stamp';
import { lang } from '../../domain/locale';

export const colorOf = (code: CmpCode): string => 'var(--cmp-e' + code.slice(2) + ')';
export const termOf = (code: CmpCode): number => +code.slice(2);
export const nameOf = (e: CmpElection): string => (lang() === 'en' && e.en) || e.ar || e.code;
/* How an election is named on screen (user, 2026-12-02): Arabic «الفترة الأولى - ٢٠١٢» (the
   term's name `t`, the year in Arabic digits), English «MC1 - 2012» (the code). */
export const labelOf = (e: Pick<CmpElection, 'code' | 'term' | 'year'>): string =>
  (lang() === 'ar' ? e.term || e.code : e.code) + ' - ' + digits(e.year);

export interface ElRow {
  key: 'registered' | 'voted' | 'not';
  count: number | null;
  change: number | null;
  tone: 'good' | 'bad' | '';
}
const toneOf = (change: number | null, up: 'good' | 'bad'): ElRow['tone'] =>
  !change ? '' : change > 0 === (up === 'good') ? 'good' : 'bad';

export interface ElView {
  code: CmpCode;
  term: number;
  color: string;
  year: number;
  label: string;
  /* The label already names the term (Arabic with `t`): the card leaves «الفترة n» out. */
  termShown: boolean;
  name: string;
  current: boolean;
  has: boolean;
  turnout: number | null;
  notShare: number | null;
  fill: number;
  rows: readonly ElRow[];
  men: number | null;
  women: number | null;
  menPart: number | null;
  womenPart: number | null;
  delta: number | null;
  vs: string | null;
  peak: string | null;
  lastVote: string;
}

export function electionViews(els: readonly CmpElection[]): ElView[] {
  return els.map((e, i) => {
    const prev = i ? els[i - 1]! : null,
      t = turnoutOf(e),
      peak = peakHour(e),
      not = notVotedOf(e),
      regChange = prev ? percentChange(prev.reg.t, e.reg.t) : null,
      votedChange = prev ? voteGrowth(prev, e) : null,
      notChange = prev ? percentChange(notVotedOf(prev), not) : null;
    const rows: ElRow[] = [
      { key: 'registered', count: e.reg.t, change: regChange, tone: '' },
      {
        key: 'voted',
        count: e.has ? e.v.t : null,
        change: votedChange,
        tone: toneOf(votedChange, 'good'),
      },
      { key: 'not', count: not, change: notChange, tone: toneOf(notChange, 'bad') },
    ];
    return {
      code: e.code,
      term: termOf(e.code),
      color: colorOf(e.code),
      year: e.year,
      label: labelOf(e),
      termShown: lang() === 'ar' && !!e.term,
      name: nameOf(e),
      current: e.code === 'MC4',
      has: e.has,
      turnout: t,
      notShare: not === null ? null : share(not, e.reg.t),
      fill: t === null ? 0 : Math.min(1, Math.max(0, t / 100)),
      rows,
      men: turnoutOf(e, 'm'),
      women: turnoutOf(e, 'f'),
      menPart: share(e.v.m, e.v.t, e.has),
      womenPart: share(e.v.f, e.v.t, e.has),
      delta: prev ? change(turnoutOf(prev), t) : null,
      vs: prev ? labelOf(prev) : null,
      peak: peak ? hourStr(peak.h) : null,
      lastVote: stampStr((e.has && stampOf(e.lastVote)) || ''),
    };
  });
}

export interface Headline {
  key: 'cmpHeadUp' | 'cmpHeadDown' | 'cmpHeadFlat' | 'cmpHeadOne';
  a: string;
  b: string;
  pts: number;
  turnout: number;
  best: ElView | null;
}
const FLAT = 0.1;
export function headlineOf(views: readonly ElView[]): Headline | null {
  const known = views.filter((v) => v.turnout !== null);
  if (!known.length) return null;
  const first = known[0]!,
    last = known[known.length - 1]!,
    best = known.reduce((a, b) => (b.turnout! > a.turnout! ? b : a));
  if (known.length === 1)
    return {
      key: 'cmpHeadOne',
      a: first.label,
      b: first.label,
      pts: 0,
      turnout: first.turnout!,
      best: null,
    };
  const pts = last.turnout! - first.turnout!;
  return {
    key: Math.abs(pts) < FLAT ? 'cmpHeadFlat' : pts > 0 ? 'cmpHeadUp' : 'cmpHeadDown',
    a: first.label,
    b: last.label,
    pts: Math.abs(pts),
    turnout: last.turnout!,
    best,
  };
}

export function niceScale(x: number): { max: number; step: number } {
  if (!(x > 0)) return { max: 10, step: 2 };
  const step = x <= 10 ? 2 : x <= 30 ? 5 : x <= 60 ? 10 : 20;
  return { max: Math.min(100, Math.ceil((x * 1.04) / step) * step), step };
}

/* A column chart's value axis: its top and a tick per step, `f` measured down from the top. */
export interface ColTick {
  f: number;
  text: string;
}
export function colAxis(x: number): { max: number; ticks: ColTick[] } {
  const { max, step } = niceScale(x);
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => ({
    f: 1 - (i * step) / max,
    text: digits(i * step),
  }));
  return { max, ticks };
}

export const HOURS_BOX = { w: 1000, h: 300, pad: 14, top: 12 };
export type HoursMode = 'cum' | 'hour';
export interface HoursPoint {
  x: number;
  y: number;
  v: number;
}
export interface HoursSeries {
  code: CmpCode;
  color: string;
  year: number;
  label: string;
  d: string;
  run: string;
  area: string;
  points: readonly (HoursPoint | null)[];
}
export interface HoursChart {
  axis: readonly number[];
  xs: readonly number[];
  labels: readonly { f: number; text: string; minor: boolean }[];
  ticks: readonly { y: number; f: number; text: string }[];
  max: number;
  series: readonly HoursSeries[];
  hour8: number | null;
}

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString();
export function runIndex(
  els: readonly CmpElection[],
  curves: readonly (readonly (number | null)[])[],
  run: CmpCode | null,
): number {
  const c = curves[els.findIndex((e) => e.code === run)];
  if (!c) return -1;
  for (let i = c.length - 1; i >= 0; i--) if (c[i] !== null) return i;
  return -1;
}
export function hoursChart(
  els: readonly CmpElection[],
  mode: HoursMode,
  run: CmpCode | null = null,
): HoursChart | null {
  const B = HOURS_BOX,
    withHours = els.filter((e) => e.has && e.hours.length);
  const axis = hourAxis(withHours.map((e) => e.hours));
  if (!axis.length) return null;
  const curves = els.map((e) => curveOf(e, axis, mode));
  const runAt = runIndex(els, curves, run);
  const top = Math.max(0, ...curves.flat().filter((v): v is number => v !== null));
  const { max, step } = niceScale(top),
    span = B.w - 2 * B.pad,
    xs = axis.map(
      (_, i) => B.pad + (axis.length === 1 ? span / 2 : (span * i) / (axis.length - 1)),
    ),
    yOf = (v: number) => B.h - ((B.h - B.top) * v) / max;
  const every = axis.length > 13 ? 2 : 1;
  const labels = axis
    .map((h, i) => ({ f: xs[i]! / B.w, text: hourStr(h), i }))
    .filter((l) => l.i % every === 0)
    .map(({ f, text, i }) => ({ f, text, minor: i % (every * 2) !== 0 }));
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => {
    const v = i * step,
      y = yOf(v);
    return { y, f: y / B.h, text: digits(v) };
  });
  const newest = els.length - 1;
  const series = els.map((e, si): HoursSeries => {
    const points = curves[si]!.map((v, i) => (v === null ? null : { x: xs[i]!, y: yOf(v), v }));
    const cut = e.code === run ? runAt : -1,
      before = cut > 0 ? points[cut - 1] : null,
      last = cut >= 0 ? points[cut] : null,
      runD =
        before && last
          ? 'M' + r1(before.x) + ' ' + r1(before.y) + 'L' + r1(last.x) + ' ' + r1(last.y)
          : '';
    const pathOf = (skip: number): string => {
      let out = '',
        pen = false;
      points.forEach((p, k) => {
        if (!p || k === skip) {
          pen = false;
          return;
        }
        out += (pen ? 'L' : 'M') + r1(p.x) + ' ' + r1(p.y);
        pen = true;
      });
      return out;
    };
    const whole = pathOf(-1),
      d = runD ? pathOf(cut) : whole;
    const real = points.filter((p): p is HoursPoint => !!p);
    const area =
      si === newest && real.length > 1 && !whole.slice(1).includes('M')
        ? 'M' +
          r1(real[0]!.x) +
          ' ' +
          B.h +
          whole.replace(/^M/, 'L') +
          'L' +
          r1(real[real.length - 1]!.x) +
          ' ' +
          B.h +
          'Z'
        : '';
    return {
      code: e.code,
      color: colorOf(e.code),
      year: e.year,
      label: labelOf(e),
      d,
      run: runD,
      area,
      points,
    };
  });
  const i8 = axis.indexOf(8);
  return { axis, xs, labels, ticks, max, series, hour8: i8 < 0 ? null : xs[i8]! };
}

export function nearestHour(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((v, i) => {
    if (Math.abs(v - x) < Math.abs(xs[best]! - x)) best = i;
  });
  return best;
}

export interface GenderRow {
  code: CmpCode;
  color: string;
  year: number;
  label: string;
  has: boolean;
  men: number | null;
  women: number | null;
  menK: number;
  womenK: number;
  gap: number | null;
  womenShare: number | null;
}
export function genderRows(els: readonly CmpElection[]): {
  rows: GenderRow[];
  max: number;
  ticks: ColTick[];
} {
  const raw = els.map((e) => ({ e, men: turnoutOf(e, 'm'), women: turnoutOf(e, 'f') }));
  const { max, ticks } = colAxis(Math.max(0, ...raw.flatMap((r) => [r.men ?? 0, r.women ?? 0])));
  const rows = raw.map(({ e, men, women }) => ({
    code: e.code,
    color: colorOf(e.code),
    year: e.year,
    label: labelOf(e),
    has: e.has,
    men,
    women,
    menK: men === null ? 0 : men / max,
    womenK: women === null ? 0 : women / max,
    gap: men === null || women === null ? null : women - men,
    womenShare: share(e.v.f, e.v.t, e.has),
  }));
  return { rows, max, ticks };
}

export interface AgeGroup {
  band: number;
  over: boolean;
  label: string;
  bars: readonly {
    code: CmpCode;
    color: string;
    year: number;
    label: string;
    v: number | null;
    k: number;
  }[];
}
export function ageGroups(
  els: readonly CmpElection[],
  who: 't' | 'm' | 'f' = 't',
): {
  groups: AgeGroup[];
  max: number;
  ticks: ColTick[];
} {
  const parts = els.map((e) => AGE_BANDS.map((_, i) => agePart(e, i, who)));
  const { max, ticks } = colAxis(
    Math.max(0, ...parts.flat().filter((v): v is number => v !== null)),
  );
  const groups = AGE_BANDS.map((band, i) => ({
    band,
    over: band === 71,
    label: band === 71 ? digits(70) : digits(band) + '–' + digits(band + 9),
    bars: els.map((e, ei) => {
      const v = parts[ei]![i]!;
      return {
        code: e.code,
        color: colorOf(e.code),
        year: e.year,
        label: labelOf(e),
        v,
        k: v === null ? 0 : v / max,
      };
    }),
  }));
  return { groups, max, ticks };
}
