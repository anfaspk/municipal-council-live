import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { parseScreenBoot } from '../../../core/screen/screen-prefs';
import { ScreenState } from '../../../core/screen/screen.state';
import { ViewportState } from '../../../core/screen/viewport.state';
import { CommandCenterState } from '../command-center.state';
import { DETAIL_KEYS, type DetailAt } from '../detail/detail-url';
import { DetailState } from '../detail/detail.state';

@Component({
  selector: 'i[psRoute]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsRouteComponent {
  private readonly screen = inject(ScreenState);
  private readonly detail = inject(DetailState);
  private readonly state = inject(CommandCenterState);
  private readonly viewport = inject(ViewportState);
  private readonly on = computed(() => this.viewport.dashForm() === 'flow');
  private kept: DetailAt | null = null;

  constructor() {
    let was = this.screen.screen();
    effect(() => {
      const s = this.screen.screen(),
        at = this.detail.at(),
        pin = this.state.pinned(),
        phone = this.on();
      untracked(() => {
        const from = was;
        was = s;
        if (!phone) return;
        if (pin) this.state.close();
        if (s === 'stats') {
          if (!at && this.kept && from !== s) this.detail.open(this.kept);
          this.kept = null;
          this.screen.statsAddress(keysOf(this.detail.at()));
        } else if (s === 'dashboard') {
          if (at && from !== s) {
            this.kept = at;
            this.detail.close();
          } else if (at) this.screen.show('stats');
          else if (pin) this.detail.open({ gov: pin });
        }
      });
    });
    this.detail.arrived = (at) => {
      if (!untracked(this.on)) return;
      this.kept = null;
      const to = at ? 'stats' : (parseScreenBoot(location.search, []).screen ?? 'dashboard');
      if (!this.screen.is(to)) this.screen.show(to);
    };
    inject(DestroyRef).onDestroy(() => (this.detail.arrived = null));
    const menu = () => void import('../../screens/phone-menu.component').catch(() => undefined);
    if (typeof requestIdleCallback === 'function') requestIdleCallback(menu);
    else setTimeout(menu, 1000);
  }
}

const keysOf = (at: DetailAt | null): Record<string, string> =>
  Object.fromEntries(
    DETAIL_KEYS.flatMap((k) => (at?.[k] === undefined ? [] : [[k, String(at[k])]])),
  );
