import { lang } from './locale';

export interface Named {
  ar: string;
  en?: string | undefined;
}
const WHOLE = new Intl.NumberFormat('en-US');

export const ALM = '\u061C';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export function shape(s: string): string {
  if (lang() !== 'ar') return s;
  const body = s.replace(/[0-9.,]/g, (c) => (c === '.' ? '٫' : c === ',' ? '٬' : AR_DIGITS[+c]!));
  return /^[+-]/.test(body) ? ALM + body : body;
}
export function unshape(s: string): string {
  return s
    .replace(/[\u061C\u200E\u200F]/g, '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',')
    .replace(/٪/g, '%');
}
export const pad2 = (n: number): string => shape(String(n).padStart(2, '0'));
const NBSP = '\u00A0';
export const dayHalf = (h: number): string => {
  const pm = ((h % 24) + 24) % 24 >= 12;
  return lang() === 'ar' ? (pm ? 'م' : 'ص') : pm ? 'PM' : 'AM';
};
const dial = (h: number): number => (((h % 24) + 24) % 24) % 12 || 12;
export const hourStr = (h: number, m = 0): string =>
  digits(dial(h)) + ':' + pad2(m) + NBSP + dayHalf(h);
export const hourNum = (h: number): string => digits(dial(h));
export const hourTick = (h: number): string => hourNum(h) + NBSP + dayHalf(h);
export function stampStr(s: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  return m ? hourStr(+m[1]!, +m[2]!) : shape(s);
}
export const dirIso = (s: string): string => (lang() === 'ar' ? '\u2067' : '\u2066') + s + '\u2069';
export const pctSign = (): string => (lang() === 'ar' ? '٪' : '%');
export const digits = (n: number): string => shape(String(Math.round(n)));

export const signed = (n: number): string =>
  shape((n < 0 ? '' : '+') + WHOLE.format(Math.round(n)));
export const fmt = (n: number): string => shape(WHOLE.format(Math.round(n)));

const two = (h: number): string => {
  const s = String(Math.abs(h)).padStart(3, '0'),
    d = s.slice(-2);
  return (h < 0 ? '-' : '') + s.slice(0, -2) + (d === '00' ? '' : '.' + d);
};
const roundOf = (x: number): number => {
  if (!Number.isFinite(x)) return 0;
  const h = +Math.abs(x).toFixed(2).replace('.', '');
  return x < 0 && h ? -h : h;
};
const cutOf = (x: number): number =>
  Number.isFinite(x) ? Math.sign(x) * Math.floor(Math.abs(x) * 100 + 1e-9) : 0;
export function hundredthsOf(part: number, whole: number): number {
  return whole > 0 ? roundOf((part / whole) * 100) : 0;
}
export const LRM = '\u200E';
const percent = (n: string): string => (lang() === 'ar' ? shape(n) + '٪' + ALM : n + '%');
export const pctNum = (x: number): string => shape(two(roundOf(x)));
export const pct = (x: number): string => percent(pctNum(x));
export const pctWhole = (x: number): string => shape(String(Math.trunc(cutOf(x) / 100)));
export const pctOf = (part: number, whole: number): string =>
  percent(two(hundredthsOf(part, whole)));
export const pts = (x: number): string => {
  const h = roundOf(x);
  return shape((h < 0 ? '' : '+') + two(h));
};
export function sharePct(x: number | string | null | undefined): string {
  if (x === null || x === undefined || x === '') return '—';
  const m = /^(\d+)(?:\.(\d+))?$/.exec(typeof x === 'number' ? String(x) : x.trim());
  if (!m) return typeof x === 'number' && Number.isFinite(x) ? pct(x) : '—';
  if ((m[2] ?? '').length > 2) return pct(+m[0]);
  const d = ((m[2] ?? '') + '00').slice(0, 2);
  return percent(String(+m[1]!) + (d === '00' ? '' : '.' + d));
}
export function clockStr(ms: number): string {
  const o = new Date(ms + 4 * 3600 * 1000);
  return hourStr(o.getUTCHours(), o.getUTCMinutes());
}

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ESC[c]!);
export const name = (o: Named | null | undefined): string =>
  o ? (lang() === 'en' && o.en) || o.ar : '';
