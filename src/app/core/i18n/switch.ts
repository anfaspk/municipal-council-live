import { ApplicationRef, InjectionToken, type Injector } from '@angular/core';
import { LANG_KEY, type Lang } from '../../domain/locale';
import { liveSwitch } from './live-switch';

export const LANG_RELOAD = new InjectionToken<boolean>('LANG_RELOAD', {
  providedIn: 'root',
  factory: () => false,
});

export function langHref(href: string, to: Lang): string {
  const u = new URL(href);
  if (to === 'ar') u.searchParams.delete('lang');
  else u.searchParams.set('lang', to);
  return u.href;
}

export function switchLang(injector: Injector, to: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, to);
  } catch {
  }
  if (injector.get(LANG_RELOAD)) location.replace(langHref(location.href, to));
  else liveSwitch(injector.get(ApplicationRef).injector, to);
}
