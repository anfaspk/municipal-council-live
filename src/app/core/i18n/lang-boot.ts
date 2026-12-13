import { isAcceptPath } from '../../domain/conflict/accept-path';
import { chooseLang, LANG_KEY, parseLang, useLang } from '../../domain/locale';
import { applyLangDir } from './lang-dir';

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
  applyLangDir();
}

readLang();
