import { LANG_KEY, type Lang } from '../../domain/locale';

export function langHref(href: string, to: Lang): string {
  const u = new URL(href);
  if (to === 'ar') u.searchParams.delete('lang');
  else u.searchParams.set('lang', to);
  return u.href;
}

export function switchLang(to: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, to);
  } catch {
  }
  location.replace(langHref(location.href, to));
}
