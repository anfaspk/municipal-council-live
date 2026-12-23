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
  share,
  turnoutOf,
} from '../../domain/compare/compare';
import { digits, fmt, hourStr, pct, pctSign, pts } from '../../domain/format';
import { cmp } from './compare-strings';
import {
  ageGroups,
  colAxis,
  ColTick,
  colorOf,
  genderRows,
  labelOf,
  runIndex,
} from './compare.model';

const show = (v: number | null): string => (v === null ? '—' : pct(v));

export type MetricKey = 'registered' | 'voted' | 'not' | 'turnout';
export interface MetricRow {
  code: CmpCode;
  color: string;
  label: string;
  text: string;
  k: number;
  note: string;
  last: boolean;
}
export interface MetricPanel {
  key: MetricKey;
  rows: readonly MetricRow[];
}
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export function metricPanels(els: readonly CmpElection[]): MetricPanel[] {
  const top = Math.max(1, ...els.map((e) => e.reg.t)),
    n = els.length - 1;
  const row = (e: CmpElection, i: number, text: string, k: number, note = ''): MetricRow => ({
    code: e.code,
    color: colorOf(e.code),
    label: labelOf(e),
    text,
    k: clamp01(k),
    note,
    last: i === n,
  });
  const ofReg = (part: number | null, e: CmpElection): [number, string] => {
    const s = part === null ? null : share(part, e.reg.t);
    return s === null ? [0, ''] : [s / 100, cmp('cmpOfReg', { p: pct(s) })];
  };
  return [
    {
      key: 'registered',
      rows: els.map((e, i) => row(e, i, fmt(e.reg.t), e.reg.t / top)),
    },
    {
      key: 'voted',
      rows: els.map((e, i) => {
        const v = e.has ? e.v.t : null;
        return row(e, i, v === null ? '—' : fmt(v), ...ofReg(v, e));
      }),
    },
    {
      key: 'not',
      rows: els.map((e, i) => {
        const v = notVotedOf(e);
        return row(e, i, v === null ? '—' : fmt(v), ...ofReg(v, e));
      }),
    },
    {
      key: 'turnout',
      rows: els.map((e, i) => {
        const t = turnoutOf(e);
        return row(e, i, show(t), (t ?? 0) / 100);
      }),
    },
  ];
}

export interface ColBar {
  key: string;
  color: string;
  k: number | null;
  run?: boolean;
}
export interface ColRow {
  color: string;
  label: string;
  text: string;
}
export interface ColGroup {
  key: string;
  label: string;
  dot: string;
  mark: boolean;
  bars: readonly ColBar[];
  title: string;
  rows: readonly ColRow[];
  notes: readonly string[];
}
export interface ColChart {
  groups: readonly ColGroup[];
  ticks: readonly ColTick[];
  counts?: boolean;
}
const pctTicks = (ticks: readonly ColTick[]): ColTick[] =>
  ticks.map((t) => ({ f: t.f, text: t.text + pctSign() }));

export function countAxis(x: number): { max: number; ticks: ColTick[] } {
  if (!(x > 0))
    return {
      max: 10,
      ticks: [
        { f: 0, text: fmt(10) },
        { f: 1, text: fmt(0) },
      ],
    };
  const raw = (x * 1.05) / 5,
    mag = 10 ** Math.floor(Math.log10(raw)),
    n = raw / mag,
    step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag,
    max = Math.ceil((x * 1.02) / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => ({
    f: 1 - (i * step) / max,
    text: fmt(i * step),
  }));
  return { max, ticks };
}

export function hourColumns(
  els: readonly CmpElection[],
  run: CmpCode | null = null,
): ColChart | null {
  const axis = hourAxis(els.filter((e) => e.has && e.hours.length).map((e) => e.hours));
  if (!axis.length) return null;
  const curves = els.map((e) => curveOf(e, axis, 'hour'));
  const runAt = runIndex(els, curves, run);
  const { max, ticks } = colAxis(
    Math.max(0, ...curves.flat().filter((v): v is number => v !== null)),
  );
  const groups = axis.map((h, i): ColGroup => {
    const text = hourStr(h);
    return {
      key: String(h),
      label: text,
      dot: '',
      mark: h === 8,
      bars: els.map((e, ei) => {
        const v = curves[ei]![i]!;
        const bar: ColBar = { key: e.code, color: colorOf(e.code), k: v === null ? null : v / max };
        return e.code === run && i === runAt ? { ...bar, run: true } : bar;
      }),
      title: cmp('cmpHourAt', { h: text }),
      rows: els.map((e, ei) => ({
        color: colorOf(e.code),
        label: labelOf(e),
        text: show(curves[ei]![i]!),
      })),
      notes: [
        ...(h === 8 ? [cmp('cmpHour8', { h: text })] : []),
        ...(i === runAt ? [cmp('cmpHourRun', { h: text })] : []),
      ],
    };
  });
  return { groups, ticks: pctTicks(ticks) };
}

export interface PeakPill {
  code: CmpCode;
  color: string;
  label: string;
  hour: string;
}
export function peakPills(els: readonly CmpElection[]): PeakPill[] {
  return els.flatMap((e) => {
    const p = peakHour(e);
    return p
      ? [{ code: e.code, color: colorOf(e.code), label: labelOf(e), hour: hourStr(p.h) }]
      : [];
  });
}

export function volumeColumns(els: readonly CmpElection[]): ColChart {
  const { max, ticks } = countAxis(Math.max(0, ...els.map((e) => e.reg.t)));
  const groups = els.map((e): ColGroup => {
    const t = turnoutOf(e);
    return {
      key: e.code,
      label: labelOf(e),
      dot: colorOf(e.code),
      mark: false,
      bars: [
        { key: 'reg', color: 'var(--cmp-reg)', k: e.reg.t / max },
        { key: 'vot', color: 'var(--cmp-vot)', k: e.has ? e.v.t / max : null },
      ],
      title: labelOf(e),
      rows: [
        { color: 'var(--cmp-reg)', label: cmp('cmpRegistered'), text: fmt(e.reg.t) },
        { color: 'var(--cmp-vot)', label: cmp('cmpVotesCast'), text: e.has ? fmt(e.v.t) : '—' },
      ],
      notes: [cmp('cmpTurnout') + ' ' + show(t)],
    };
  });
  return { groups, ticks, counts: true };
}

export function genderColumns(els: readonly CmpElection[]): ColChart {
  const g = genderRows(els);
  const groups = g.rows.map((r): ColGroup => {
    const notes: string[] = [];
    if (r.gap !== null) notes.push(cmp('cmpGap', { p: pts(r.gap) }));
    if (r.womenShare !== null) notes.push(cmp('cmpWomenShare', { p: pct(r.womenShare) }));
    return {
      key: r.code,
      label: r.label,
      dot: r.color,
      mark: false,
      bars: [
        { key: 'm', color: 'var(--male)', k: r.men === null ? null : r.menK },
        { key: 'f', color: 'var(--female)', k: r.women === null ? null : r.womenK },
      ],
      title: r.label,
      rows: r.has
        ? [
            { color: 'var(--male)', label: cmp('cmpMen'), text: show(r.men) },
            { color: 'var(--female)', label: cmp('cmpWomen'), text: show(r.women) },
          ]
        : [],
      notes: r.has ? notes : [cmp('cmpNoData')],
    };
  });
  return { groups, ticks: pctTicks(g.ticks) };
}

export interface SexTile {
  who: 'm' | 'f';
  label: string;
  turnout: number | null;
  delta: number | null;
  vs: string | null;
}
export function sexTiles(els: readonly CmpElection[]): SexTile[] {
  const known = els.filter((e) => e.has),
    last = known[known.length - 1],
    first = known.length > 1 ? known[0]! : null;
  return (['m', 'f'] as const).map((who) => {
    const t = last ? turnoutOf(last, who) : null;
    return {
      who,
      label: last ? labelOf(last) : '',
      turnout: t,
      delta: first ? change(turnoutOf(first, who), t) : null,
      vs: first ? labelOf(first) : null,
    };
  });
}

export function ageColumns(els: readonly CmpElection[], who: 't' | 'm' | 'f'): ColChart {
  const a = ageGroups(els, who);
  const groups = a.groups.map((g): ColGroup => ({
    key: String(g.band),
    label: g.over ? cmp('cmpAgeOver', { n: g.label }) : g.label,
    dot: '',
    mark: false,
    bars: g.bars.map((b) => ({ key: b.code, color: b.color, k: b.v === null ? null : b.k })),
    title: cmp('cmpAgeBand', { n: g.over ? cmp('cmpAgeOver', { n: g.label }) : g.label }),
    rows: g.bars.map((b) => ({ color: b.color, label: b.label, text: show(b.v) })),
    notes: [],
  }));
  return { groups, ticks: pctTicks(a.ticks) };
}

export interface TableCol {
  text: string;
  color: string;
}
export interface TableRow {
  key: string;
  head: string;
  cells: readonly string[];
}
export interface DataTable {
  cols: readonly TableCol[];
  rows: readonly TableRow[];
}
const elCols = (first: string, els: readonly CmpElection[]): TableCol[] => [
  { text: first, color: '' },
  ...els.map((e) => ({ text: labelOf(e), color: colorOf(e.code) })),
];
export function hoursTable(els: readonly CmpElection[]): DataTable | null {
  const axis = hourAxis(els.filter((e) => e.has && e.hours.length).map((e) => e.hours));
  if (!axis.length) return null;
  const curves = els.map((e) => curveOf(e, axis, 'hour'));
  return {
    cols: elCols(cmp('cmpHourCol'), els),
    rows: axis.map((h, i) => ({
      key: String(h),
      head: hourStr(h),
      cells: els.map((e, ei) => {
        const v = curves[ei]![i]!,
          n = e.hours.find((x) => x.h === h)?.t;
        return v === null ? '—' : pct(v) + ' · ' + fmt(n ?? 0);
      }),
    })),
  };
}
export function agesTable(els: readonly CmpElection[], who: 't' | 'm' | 'f'): DataTable {
  return {
    cols: elCols(cmp('cmpAgeCol'), els),
    rows: AGE_BANDS.map((band, i) => ({
      key: String(band),
      head:
        band === 71 ? cmp('cmpAgeOver', { n: digits(70) }) : digits(band) + '–' + digits(band + 9),
      cells: els.map((e) => show(agePart(e, i, who))),
    })),
  };
}
