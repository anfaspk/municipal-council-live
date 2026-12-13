import { InjectionToken } from '@angular/core';

export const LANG_FADE = new InjectionToken<(apply: () => void) => void>('LANG_FADE', {
  providedIn: 'root',
  factory: () => (apply) => apply(),
});
