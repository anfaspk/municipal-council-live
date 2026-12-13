import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import type { Screen } from '../../../core/screen/screen-prefs';
import { ScreenState } from '../../../core/screen/screen.state';
import type { CountStore } from '../../../data/count.store';
import { IconComponent, IconName } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { DetailState } from '../detail/detail.state';

interface Go {
  readonly screen: Screen;
  readonly icon: IconName;
  readonly label: string;
  readonly desc: string;
}

const LINKS: readonly Go[] = [
  { screen: 'compare', icon: 'trend', label: 'compare', desc: 'goCmpD' },
  { screen: 'voters', icon: 'layers', label: 'voters', desc: 'goVcD' },
  { screen: 'tv', icon: 'tv', label: 'goTv', desc: 'goTvD' },
];
const WALL: Go = { screen: 'wall', icon: 'ballot', label: 'goWall', desc: 'goWallD' };
const WINNERS: Go = { screen: 'winners', icon: 'medal', label: 'goWin', desc: 'goWinD' };

@Component({
  selector: 'section.cc-kpis',
  imports: [IconComponent, TPipe],
  template: `@for (g of links(); track g.screen) {
    <button class="mj-glass mj-kpi cc-go" type="button" [attr.data-go]="g.screen" (click)="screen.show(g.screen)">
      <span class="holo"></span><span class="ghost"><svg [mjIcon]="g.icon"></svg></span>
      <span class="top"><span class="mj-kpi-header">{{ g.label | t }}</span><span class="cc-go-ic"><svg [mjIcon]="g.icon"></svg></span></span>
      <span class="foot"><span class="cc-go-d">{{ g.desc | t }}</span><span class="cc-go-cta"><svg class="cc-go-arr" [mjIcon]="'next'"></svg></span></span>
    </button>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpisComponent {
  protected readonly screen = inject(ScreenState);
  private readonly clock = inject(ServerClock);
  private readonly detail = inject(DetailState);
  private readonly injector = inject(Injector);
  private readonly count = signal<CountStore | null>(null);
  protected readonly links = computed<readonly Go[]>(() => [
    ...LINKS,
    this.count()?.published() ? WINNERS : WALL,
  ]);

  constructor() {
    let loading = false;
    effect(() => {
      if (!this.clock.counting() || loading) return;
      loading = true;
      import('../../../data/count.store')
        .then((m) => this.count.set(this.injector.get(m.CountStore)))
        .catch(() => (loading = false));
    });
    effect((onCleanup) => {
      const c = this.count();
      if (!c || !this.screen.is('dashboard') || this.detail.at()) return;
      untracked(() => c.start(this));
      onCleanup(() => c.stop(this));
    });
  }
}
