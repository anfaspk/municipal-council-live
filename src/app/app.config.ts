import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  Injector,
  provideBrowserGlobalErrorListeners,
  provideEnvironmentInitializer,
} from '@angular/core';
import { LangState } from './core/i18n/lang.state';
import { LANG_FADE } from './core/i18n/lang-fade';
import { OnceErrorHandler } from './core/log/error-handler';
import { NavHistory } from './core/screen/nav-history';
import { SCREEN_SWAP, type ScreenSwap } from './core/screen/screen.state';
import { Leaving } from './data/leaving';
import { FRAME_READS } from './core/screen/viewport.state';
import { FrameLoop } from './shared/motion/frame-loop.service';
import { viewSwap } from './shared/motion/view-swap';
import { SHEET_HISTORY, type SheetHistory } from './shared/ui/sheet/sheet-history';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideEnvironmentInitializer(() => void inject(LangState)),
    { provide: ErrorHandler, useClass: OnceErrorHandler },
    { provide: FRAME_READS, useExisting: FrameLoop },
    { provide: SHEET_HISTORY, useFactory: sheetHistory },
    { provide: SCREEN_SWAP, useFactory: screenSwap },
    { provide: LANG_FADE, useFactory: langFade },
  ],
};

export function sheetHistory(): SheetHistory {
  const nav = inject(NavHistory);
  const leaving = new Leaving<'sheet'>();
  return {
    enter(back) {
      if (leaving.has('sheet')) leaving.stay('sheet');
      else nav.push('sheet', {}, location.pathname + location.search + location.hash);
      const stop = nav.listen('sheet', () => {
        stop();
        back();
      });
      return () => {
        stop();
        leaving.go('sheet', () => nav.back('sheet'));
      };
    },
  };
}

function langFade(): (apply: () => void) => void {
  const injector = inject(Injector);
  return (apply) => viewSwap(apply, injector);
}

function screenSwap(): ScreenSwap {
  const injector = inject(Injector);
  return (apply, form) =>
    form || document.documentElement.dataset['form'] === 'flow'
      ? viewSwap(apply, injector)
      : apply();
}
