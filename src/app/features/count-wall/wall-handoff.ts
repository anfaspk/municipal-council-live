import { DestroyRef, effect, inject, untracked } from '@angular/core';
import { AUTO_SCREENS } from '../../core/screen/auto-screens';
import { ScreenState } from '../../core/screen/screen.state';
import { CountStore } from '../../data/count.store';
import { publishedCount } from '../../domain/count/diff';

export function handOffToWinners(): void {
  if (!inject(AUTO_SCREENS)) return;
  const screen = inject(ScreenState),
    feed = inject(CountStore);
  let from: number | null = null;
  let seen: { r: string; done: number } | null = null;
  const now = (answered = feed.ready()): { r: string; done: number | null } | null => {
    if (screen.handedOver || !screen.is('wall') || !answered) return null;
    const r = screen.region(),
      one = r === 'nat' ? null : feed.gov(r);
    if (one ? one.unread : feed.govs.some((g) => g.unread)) return { r, done: null };
    return { r, done: publishedCount(r === 'nat' ? feed.govs : [one]) };
  };
  const due = (n: { r: string; done: number | null } | null): boolean =>
    !!n?.done && (seen?.r === n.r ? n.done > seen.done : !screen.chosen());
  inject(DestroyRef).onDestroy(feed.holdDetails(() => untracked(() => due(now(true)))));
  effect(() => {
    const at = feed.updatedAt();
    if (!screen.is('wall')) from = null;
    else from ??= feed.ready() ? at : 0;
    const n = now(),
      go = due(n);
    if (n && screen.chosen() && from === at) seen = null;
    else if (n?.done != null) seen = { r: n.r, done: n.done };
    else if (seen?.r !== n?.r) seen = null;
    if (!go) return;
    screen.handedOver = true;
    untracked(() => screen.showWinners(screen.region()));
  });
}
