import { ApplicationRef, type Injector } from '@angular/core';
import { LANG_KEY, type Lang } from '../../domain/locale';
import { liveSwitch } from './live-switch';

export function switchLang(injector: Injector, to: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, to);
  } catch {
  }
  liveSwitch(injector.get(ApplicationRef).injector, to);
}
