
export type Lang = 'ar' | 'en';
export const LANGS: readonly Lang[] = ['ar', 'en'];

export const LANG_KEY = 'majlis.lang';

let current: Lang = 'ar';
let watch: (() => void) | null = null;

export const lang = (): Lang => (watch?.(), current);
export function useLang(l: Lang): void {
  current = l;
}
export function onLangRead(read: (() => void) | null): void {
  watch = read;
}

export const isRtl = (): boolean => lang() === 'ar';
export const forwardArrow = (): 'ArrowLeft' | 'ArrowRight' =>
  isRtl() ? 'ArrowLeft' : 'ArrowRight';
export const backArrow = (): 'ArrowLeft' | 'ArrowRight' => (isRtl() ? 'ArrowRight' : 'ArrowLeft');
export const dirOf = (): 'rtl' | 'ltr' => (isRtl() ? 'rtl' : 'ltr');

export const asLang = (v: string | null | undefined): Lang | null =>
  LANGS.includes(v as Lang) ? (v as Lang) : null;

export const parseLang = (search: string): Lang | null =>
  asLang(new URLSearchParams(search).get('lang'));

export const chooseLang = (search: string, saved: string | null | undefined): Lang =>
  parseLang(search) ?? asLang(saved) ?? 'ar';

export function langUrl(url: string): string {
  const l = lang();
  if (l === 'ar') return url;
  const u = new URL(url, 'http://x');
  if (u.searchParams.has('lang')) return url;
  u.searchParams.set('lang', l);
  return /^[a-z][\w+.-]*:/i.test(url) ? u.href : u.pathname + u.search + u.hash;
}

export const listSep = (): string => (isRtl() ? '، ' : ', ');

const COLLATORS = new Map<Lang, Intl.Collator>();
export function compareText(a: string, b: string): number {
  const l = lang();
  let c = COLLATORS.get(l);
  if (!c) COLLATORS.set(l, (c = new Intl.Collator(l)));
  return c.compare(a, b);
}

export function intlTag(kind: 'number' | 'text'): string {
  const l = lang();
  if (kind === 'text') return l;
  return l === 'ar' ? 'ar-OM-u-nu-arab' : 'en-GB';
}
