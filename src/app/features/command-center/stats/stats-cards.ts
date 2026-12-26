import { dayHalf, digits, dirIso, fmt, hourNum, hourStr, pct, pctOf } from '../../../domain/format';
import { type Age, ageLabel, ageTotal } from '../../../domain/stats/age';
import type { VillageDetail } from '../../../domain/stats/place';
import type { BarGroup } from '../../../shared/ui/phone/bars.model';
import type { PhoneTableRow } from '../../../shared/ui/phone/phone-table.component';
import { rateModel } from '../detail/parts/age.model';
import { vilAges } from '../detail/vil/vil.model';
import { ps } from './phone-stats-strings';
import {
  hourColor,
  hourRows,
  type HoursLook,
  type ListBy,
  type Listed,
  partOf,
  peakHour,
  type PlaceNow,
  type PlaceRow,
  runningHours,
  towerColor,
} from './stats.model';


const orDash = (v: number | null) => (v === null ? '—' : fmt(v));

export function hoursCard(now: PlaceNow, look: HoursLook) {
  const rows = hourRows(now.hours),
    shown = look === 'sum' ? runningHours(rows) : rows,
    peak = peakHour(rows),
    span = (h: number) => dirIso(hourStr(h) + '–' + hourStr(h + 1));
  return {
    groups: shown.map((x, i): BarGroup => ({
      id: String(x.h),
      label: hourNum(x.h),
      sub: dayHalf(x.h),
      mark: look !== 'sum' && x.h === peak?.h,
      bars: [{ parts: [x.m, x.f], color: hourColor(i, shown.length) }],
    })),
    rows: shown.map((x): PhoneTableRow => ({
      id: String(x.h),
      name: span(x.h),
      cells: [fmt(x.m), fmt(x.f), fmt(x.v)],
    })),
    men: orDash(now.voted.m),
    women: orDash(now.voted.f),
    peak: peak && {
      text: ps('psPeak', { h: span(peak.h), n: fmt(peak.v) }),
      share: now.voted.t ? pctOf(peak.v, now.voted.t) : '—',
    },
  };
}

export function agesCard(a: Age | null) {
  const sum = ageTotal(a);
  return {
    groups: (a ?? []).map((r): BarGroup => ({
      id: String(r.band),
      label: dirIso(ageLabel(r.band)),
      bars: [
        { parts: [r.m], color: 'var(--male)' },
        { parts: [r.f], color: 'var(--female)' },
      ],
    })),
    rows: (a ?? []).map((r): PhoneTableRow => ({
      id: String(r.band),
      name: ageLabel(r.band),
      cells: [orDash(r.m), orDash(r.f), orDash(r.v)],
    })),
    men: orDash(sum?.m ?? null),
    women: orDash(sum?.f ?? null),
  };
}

export function towersCard(rows: readonly Listed[], all: number, gov: string | undefined) {
  const list = rows.map((r, i) => ({
    r,
    n: digits(r.rank),
    color: gov === undefined ? `var(--gov-${r.id})` : towerColor(gov, i, rows.length),
  }));
  return {
    groups: list.map(({ r, n, color }): BarGroup => ({
      id: String(r.id),
      label: n,
      bars: [{ parts: [r.voted], color }],
    })),
    legend: list.map(({ r, n, color }) => ({ id: r.id, n, color, name: r.name })),
    rows: list.map(({ r, color }): PhoneTableRow => ({
      id: String(r.id),
      name: r.name,
      dot: color,
      cells: [fmt(r.voted), all ? pctOf(r.voted, all) : '—'],
    })),
  };
}

export interface ListLine {
  id: number;
  key: string;
  n: number;
  rank: string;
  name: string;
  big: string;
  small: string;
  k: number;
  figs: readonly [string, string];
}
const women = (r: Listed) => (r.women === null ? '—' : pct(r.women));
export function listLine(r: Listed, by: ListBy, kind: 'gov' | 'wil' | 'vil'): ListLine {
  const [big, small, k, a, b] =
    by === 'votes'
      ? [fmt(r.voted), pct(r.t), r.t, 'voted', 'turnout']
      : by === 'turnout'
        ? [pct(r.t), fmt(r.voted), r.t, 'turnout', 'voted']
        : [women(r), fmt(r.votedF), r.women ?? 0, 'women', 'womenVoted'];
  return {
    id: r.id,
    key: `${kind}.${r.id}`,
    n: r.rank,
    rank: digits(r.rank),
    name: r.name,
    big,
    small,
    k: Math.min(1, k / 100),
    figs: [`${kind}.${r.id}.${a}`, `${kind}.${r.id}.${b}`],
  };
}
export function unreadLine(r: PlaceRow, by: ListBy, kind: 'gov' | 'wil' | 'vil'): ListLine {
  const line = listLine({ ...r, rank: 0, t: 0, women: null }, by, kind);
  return { ...line, rank: '—', big: '—', small: '—', k: 0 };
}
export const unreadRows = (rows: readonly PlaceRow[]): PhoneTableRow[] =>
  rows.map((r) => ({ id: String(r.id), name: r.name, cells: ['—', '—', '—'] }));
export const listRows = (rows: readonly Listed[]): PhoneTableRow[] =>
  rows.map((r) => ({
    id: String(r.id),
    name: r.name,
    cells: [fmt(r.voted), pct(r.t), women(r)],
  }));

export function funnelCard(now: PlaceNow) {
  const steps = [
      { key: 'pop', v: now.pop },
      { key: 'reg', v: now.reg.t },
      { key: 'vot', v: now.voted.t },
    ],
    whole = Math.max(0, ...steps.map((s) => s.v ?? 0));
  return steps.map((s) => ({
    key: s.key,
    label: ps('psF-' + s.key),
    n: orDash(s.v),
    k: partOf(s.v, whole),
  }));
}

export function rateCard(d: VillageDetail | undefined, now: PlaceNow) {
  const m = rateModel(d ? vilAges(d) : [], now.t),
    list = m.rows.map((r) => ({ b: r.label, p: r.t === null ? '—' : pct(r.t), t: r.t }));
  return {
    none: now.voted.t === 0,
    ref: now.t,
    groups: list.map((r, i): BarGroup => ({
      id: r.b,
      label: dirIso(r.b),
      tip: r.p,
      bars: [{ parts: [r.t], color: `var(--app-band-${i + 1})` }],
    })),
    said: ps('psRateL', { list: list.map((r) => r.b + ' ' + r.p).join(' · ') }),
    hi: m.hi ? ps('psRateHi', { b: m.hi.label, p: pct(m.hi.t!) }) : '',
  };
}
