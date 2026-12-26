import { afterNextRender, DestroyRef, effect, inject, Injector } from '@angular/core';

export function keepFeedScroll(away: () => boolean, closed?: () => void): void {
  const injector = inject(Injector);
  let at = 0,
    paged = away();
  const kept = () => {
    if (!away()) at = scrollY;
  };
  addEventListener('scroll', kept, { passive: true });
  inject(DestroyRef).onDestroy(() => removeEventListener('scroll', kept));
  effect(() => {
    const now = away();
    if (now === paged) return;
    paged = now;
    if (now) return;
    afterNextRender(() => scrollTo({ top: at }), { injector });
    closed?.();
  });
}
