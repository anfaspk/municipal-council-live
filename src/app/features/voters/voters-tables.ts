import { fmt, hourStr, name, pct, pctSign, pts } from '../../domain/format';
import {
  SEX_F,
  SEX_M,
  VtHourCol,
  VtHourMode,
  VtProfile,
  VtTypesView,
} from '../../domain/voters/voters-view';
import { vc } from './voters-strings';
import { colorOf, countAxis, shareOf, VcSeries } from './voters.model';

const num = (n: number | null): string => (n === null ? '—' : fmt(n));

export interface VcCol {
  text: string;
  color: string;
}
export interface VcRow {
  key: string;
  head: string;
  color: string;
  mark: boolean;
  cells: readonly string[];
}
export interface VcTable {
  cols: readonly VcCol[];
  rows: readonly VcRow[];
  foot: VcRow | null;
}
const col = (key: string, color = ''): VcCol => ({ text: vc(key), color });
const row = (key: string, head: string, cells: string[], color = '', mark = false): VcRow => ({
  key,
  head,
  color,
  mark,
  cells,
});

export function catTable(v: VtTypesView, lit: number | null): VcTable {
  return {
    cols: [
      col('vcColType'),
      col('vcColVotes'),
      col('vcColShare'),
      col('vcMen'),
      col('vcWomen'),
      col('vcColWomenIn'),
    ],
    rows: v.rows.map((r) =>
      row(
        String(r.type.id),
        name(r.type),
        [
          num(r.x),
          shareOf(r.x, v.total),
          num(r.m),
          num(r.f),
          shareOf(r.f, r.m === null || r.f === null ? null : r.m + r.f),
        ],
        colorOf(r.type.id),
        r.type.id === lit,
      ),
    ),
    foot: row('all', vc('vcColTotal'), [num(v.total), v.total ? pct(100) : '—', '', '', '']),
  };
}

export function sexTable(v: VtTypesView, lit: number | null): VcTable {
  return {
    cols: [
      col('vcColType'),
      col('vcMen', colorOf(SEX_M)),
      col('vcColMenIn'),
      col('vcWomen', colorOf(SEX_F)),
      col('vcColWomenIn'),
      col('vcColGap'),
    ],
    rows: v.rows.map((r) => {
      const whole = r.m === null || r.f === null ? null : r.m + r.f;
      return row(
        String(r.type.id),
        name(r.type),
        [
          num(r.m),
          shareOf(r.m, whole),
          num(r.f),
          shareOf(r.f, whole),
          whole ? pts(((r.m! - r.f!) / whole) * 100) : '—',
        ],
        colorOf(r.type.id),
        r.type.id === lit,
      );
    }),
    foot: null,
  };
}

export function profileTable(p: VtProfile, lit: number | null): VcTable {
  const s = (k: number | null) => (k === null ? '—' : pct(k * 100));
  return {
    cols: [
      col('vcColType'),
      col('vcColOfMen', colorOf(SEX_M)),
      col('vcColOfWomen', colorOf(SEX_F)),
      col('vcColGap'),
    ],
    rows: p.rows.map((r) =>
      row(
        String(r.type.id),
        name(r.type),
        [s(r.mk), s(r.fk), r.mk === null || r.fk === null ? '—' : pts((r.mk - r.fk) * 100)],
        colorOf(r.type.id),
        r.type.id === lit,
      ),
    ),
    foot: row('all', vc('vcColTotal'), [num(p.m), num(p.f), '']),
  };
}

export function hoursTable(
  cols: readonly VtHourCol[],
  series: readonly VcSeries[],
  mode: VtHourMode,
): VcTable {
  const cell = (x: number) => (mode === 'mix' ? pct(x * 100) : fmt(x));
  return {
    cols: [
      col('vcColHour'),
      ...series.map((s) => ({ text: s.label, color: s.color })),
      col(mode === 'cum' ? 'vcColSoFar' : 'vcColVotes'),
    ],
    rows: cols.map((c) =>
      row(String(c.h), hourStr(c.h), [...c.parts.map(cell), fmt(c.sum)], '', c.h === 8),
    ),
    foot: null,
  };
}

export interface VcColBar {
  key: string;
  color: string;
  k: number | null;
}
export interface VcColGroup {
  key: string;
  id: number;
  label: string;
  dot: string;
  bars: readonly VcColBar[];
  title: string;
  rows: readonly { color: string; label: string; text: string }[];
}
export interface VcColChart {
  groups: readonly VcColGroup[];
  ticks: readonly { f: number; text: string }[];
}
export function profileChart(p: VtProfile): VcColChart {
  const top = Math.max(0, ...p.rows.flatMap((r) => [r.mk ?? 0, r.fk ?? 0])) * 100,
    ax = countAxis(top);
  const bar = (key: string, color: string, k: number | null): VcColBar => ({
    key,
    color,
    k: k === null ? null : (k * 100) / ax.top,
  });
  return {
    ticks: ax.ticks.map((n) => ({ f: n / ax.top, text: fmt(n) + pctSign() })),
    groups: p.rows.map((r) => ({
      key: String(r.type.id),
      id: r.type.id,
      label: name(r.type),
      dot: colorOf(r.type.id),
      bars: [bar('m', colorOf(SEX_M), r.mk), bar('f', colorOf(SEX_F), r.fk)],
      title: name(r.type),
      rows: [
        {
          color: colorOf(SEX_M),
          label: vc('vcColOfMen'),
          text: r.mk === null ? '—' : pct(r.mk * 100) + ' · ' + num(r.m),
        },
        {
          color: colorOf(SEX_F),
          label: vc('vcColOfWomen'),
          text: r.fk === null ? '—' : pct(r.fk * 100) + ' · ' + num(r.f),
        },
      ],
    })),
  };
}
