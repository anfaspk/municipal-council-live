import { t } from '../../../../core/i18n/i18n';
import { digits, fmt, hourStr, pad2 } from '../../../../domain/format';
import { CmpElection } from '../../../../domain/compare/compare';
import { lang, listSep } from '../../../../domain/locale';
import { signedPct } from '../../../command-center/insights/insights-hours.model';
import { mfT } from '../map-full-strings';
import { HvHour, HvSeries, Hourly, leadOf, liveChange, upToDone } from './hourly.model';

export const eClass = (s: HvSeries): string => 'e' + s.code.slice(2);
export const yearOf = (s: HvSeries): string => digits(s.year);
const range = (h: number) => t('ixHrsHour', { a: hourStr(h), b: hourStr(h + 1) });
const count = (n: number | null) => (n === null ? '—' : fmt(n));

export interface HvBar {
  e: string;
  k: number | null;
  run: boolean;
}
export interface HvCol {
  h: number;
  tick: string;
  bars: HvBar[];
  state: HvHour['state'];
  lead: string | null;
  aria: string;
}
export interface HvLegend {
  e: string;
  label: string;
  live: boolean;
}

export function colsOf(x: Hourly, cum: boolean, max: number, every = 2): HvCol[] {
  return x.hours.map((hr, i) => {
    const vals = cum ? hr.cum : hr.v;
    return {
      h: hr.h,
      tick: i % every === 0 ? pad2(hr.h) : '',
      bars: x.series.map((s, si) => ({
        e: eClass(s),
        k: vals[si] === null ? null : vals[si]! / max,
        run: s.live && hr.state === 'run',
      })),
      state: hr.state,
      lead: leadClass(x, hr.lead),
      aria:
        range(hr.h) +
        ': ' +
        x.series.map((s, si) => yearOf(s) + ' ' + count(vals[si] ?? null)).join(listSep()),
    };
  });
}
const leadClass = (x: Hourly, lead: number | null): string | null =>
  lead === null ? null : lead < 0 ? 'lv' : eClass(x.series[lead]!);

export function termOf(e: CmpElection): string {
  if (lang() === 'ar') return e.term;
  const i = e.en.lastIndexOf(' - ');
  return i < 0 ? '' : e.en.slice(i + 3).trim();
}

export const legendOf = (x: Hourly): HvLegend[] =>
  x.series.map((s) => ({ e: eClass(s), label: yearOf(s), live: s.live }));

function sayLead(x: Hourly, lead: number | null, gap: number | null): string {
  if (lead === null) return '';
  if (lead < 0) return t('ixHrsLevel');
  return mfT('hvLead', { y: yearOf(x.series[lead]!), n: fmt(gap ?? 0) });
}

export interface HvMini {
  badge: { e: string; text: string } | null;
  foot: string;
}
export function miniOf(x: Hourly): HvMini {
  const hr = x.done >= 0 ? x.hours[x.done]! : null;
  if (hr && hr.lead !== null) {
    const lead = hr.lead;
    return {
      badge: { e: leadClass(x, lead)!, text: lead < 0 ? '=' : yearOf(x.series[lead]!) },
      foot: mfT('hvLast', { r: range(hr.h), s: sayLead(x, lead, hr.gap) }),
    };
  }
  return { badge: null, foot: x.live >= 0 && x.done < 0 ? mfT('hvWait') : '' };
}

export interface HvKpi {
  e: string;
  label: string;
  live: boolean;
  value: string;
  sub: string;
  delta: { text: string; up: boolean } | null;
  led: string;
}
export function kpisOf(x: Hourly): HvKpi[] {
  const at = upToDone(x),
    by = x.done >= 0 ? mfT('hvBy', { h: hourStr(x.hours[x.done]!.h + 1) }) : '',
    lv = x.live >= 0 ? x.series[x.live]! : null;
  return x.series.map((s, i) => {
    const ch = liveChange(x, i);
    return {
      e: eClass(s),
      label: t('ixHrsNow', { y: yearOf(s) }),
      live: s.live,
      value: count(x.done >= 0 ? (at[i] ?? null) : s.total),
      sub: by || mfT(s.live ? 'hvSoFar' : 'hvDay'),
      delta:
        ch === null || !lv
          ? null
          : { text: mfT('hvVs', { y: yearOf(lv), p: signedPct(ch) }), up: ch >= 0 },
      led: x.done >= 0 && x.series.length > 1 ? mfT('hvLed', { n: x.led[i]! }) : '',
    };
  });
}

export interface HvTip {
  range: string;
  rows: { e: string; label: string; value: string }[];
  say: string;
  tone: 'done' | 'run' | 'soon';
}
export function tipOf(x: Hourly, i: number, cum: boolean): HvTip | null {
  const hr = x.hours[i];
  if (!hr) return null;
  const vals = cum ? hr.cum : hr.v;
  const rows = x.series.map((s, si) => ({
    e: eClass(s),
    label: t('ixHrsNow', { y: yearOf(s) }),
    value: count(vals[si] ?? null),
  }));
  if (hr.state !== 'done')
    return {
      range: range(hr.h),
      rows,
      say: hr.state === 'run' ? mfT('hvRun') : t('ixHrsSoon'),
      tone: hr.state,
    };
  const { lead, gap } = cum ? leadOf(vals) : hr;
  return { range: range(hr.h), rows, say: sayLead(x, lead, gap), tone: 'done' };
}

export interface HvLogRow {
  i: number;
  range: string;
  e: string;
  pill: string;
  say: string;
}
export function logOf(x: Hourly): HvLogRow[] {
  const rows: HvLogRow[] = [];
  for (let i = x.last; i >= 0; i--) {
    const hr = x.hours[i]!;
    if (hr.state === 'run') {
      rows.push({ i, range: range(hr.h), e: 'run', pill: '●', say: mfT('hvRun') });
      continue;
    }
    const e = leadClass(x, hr.lead);
    rows.push({
      i,
      range: range(hr.h),
      e: e ?? 'lv',
      pill: hr.lead === null || hr.lead < 0 ? '=' : yearOf(x.series[hr.lead]!),
      say: sayLead(x, hr.lead, hr.gap) || '—',
    });
  }
  return rows;
}

export interface HvLine {
  e: string;
  pts: string;
}
export function linesOf(x: Hourly, max: number): HvLine[] {
  return x.series.map((s, si) => {
    const pts = ['0,100'];
    x.hours.forEach((hr, i) => {
      const c = hr.cum[si];
      if (c !== null && c !== undefined) pts.push(i + 1 + ',' + (100 - (c / max) * 100).toFixed(2));
    });
    return { e: eClass(s), pts: pts.length > 1 ? pts.join(' ') : '' };
  });
}
