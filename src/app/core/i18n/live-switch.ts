import { afterNextRender, type Injector } from '@angular/core';
import type { Lang } from '../../domain/locale';
import { LANG_FADE } from './lang-fade';
import { applyLangMeta } from './lang-meta';
import { LangState } from './lang.state';

export { LANG_FADE };

export function liveSwitch(injector: Injector, to: Lang): void {
  const state = injector.get(LangState);
  if (to === state.lang()) return;
  const html = document.documentElement,
    flow = html.dataset['form'] === 'flow',
    y = window.scrollY;
  injector.get(LANG_FADE)(() => {
    state.set(to);
    applyLangMeta();
    if (flow && y > 0) afterNextRender(() => keepScroll(y, html), { injector });
  });
}

const RETRIES = 20,
  STEP = 50;
function keepScroll(y: number, html: HTMLElement, left = RETRIES): void {
  const room = html.scrollHeight - window.innerHeight;
  window.scrollTo(0, Math.min(y, room));
  if (room < y && left > 0) setTimeout(() => keepScroll(y, html, left - 1), STEP);
}
