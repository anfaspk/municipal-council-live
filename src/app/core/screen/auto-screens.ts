import { InjectionToken } from '@angular/core';
import { HOSTING } from '../../domain/hosting';

export const AUTO_SCREENS = new InjectionToken<boolean>('automatic screens', {
  providedIn: 'root',
  factory: () => HOSTING.autoScreens,
});
