import { effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { t } from '../../../core/i18n/i18n';
import { ScreenState } from '../../../core/screen/screen.state';
import { TurnoutStore } from '../../../data/turnout.store';
import { name, pct } from '../../../domain/format';
import { ScreenUpdates, type ScreenEvent } from '../../screens/screen-updates';

type Said = Extract<ScreenEvent, { type: 'cross' | 'milestone' | 'complete' }>;
const RANK = { complete: 3, milestone: 2, cross: 1 };
const SHOW_MS = 4000;

@Injectable()
export class ShellSay {
  private readonly screen = inject(ScreenState);
  private readonly stats = inject(TurnoutStore);
  readonly toast = signal<{ title: string; sub: string } | null>(null);
  readonly line = signal('');
  private said: Said | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(ScreenUpdates)
      .now.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e.type === 'cross' || e.type === 'milestone' || e.type === 'complete') this.announce(e);
        if (e.type === 'milestone') this.show(t('milestone', { p: pct(e.p) }), t('milestoneSub'));
      });
    effect((onCleanup) => {
      onCleanup(() => clearTimeout(this.timer));
      if (this.screen.is('dashboard')) return;
      this.line.set('');
      this.toast.set(null);
    });
  }

  show(title: string, sub = ''): void {
    clearTimeout(this.timer);
    this.toast.set({ title, sub });
    this.timer = setTimeout(() => this.toast.set(null), SHOW_MS);
  }
  say(text: string): void {
    if (this.screen.is('dashboard')) this.line.set(text);
  }
  private announce(e: Said): void {
    const first = !this.said;
    if (!first && RANK[e.type] <= RANK[this.said!.type]) return;
    this.said = e;
    if (!first) return;
    queueMicrotask(() => {
      const s = this.said;
      this.said = null;
      if (!s) return;
      this.say(
        s.type === 'complete'
          ? t('finalCount') + ': ' + pct(this.stats.national().turnout)
          : s.type === 'milestone'
            ? t('milestone', { p: pct(s.p) })
            : t('passes', { g: name(s.gov), p: pct(s.p) }),
      );
    });
  }
}
