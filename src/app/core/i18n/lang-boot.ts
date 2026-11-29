import { isAcceptPath } from '../../domain/conflict/accept-path';
import { chooseLang, dirOf, LANG_KEY, lang, parseLang, useLang } from '../../domain/locale';

export function readLang(): void {
  if (isAcceptPath(location.pathname)) return useLang('ar');
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LANG_KEY);
  } catch {
  }
  useLang(chooseLang(location.search, saved));
  const asked = parseLang(location.search);
  if (asked && asked !== saved) {
    try {
      localStorage.setItem(LANG_KEY, asked);
    } catch {
    }
  }
  document.documentElement.lang = lang();
  document.documentElement.dir = dirOf();
}

readLang();
