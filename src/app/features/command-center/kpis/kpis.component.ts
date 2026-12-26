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
import { t } from '../../../core/i18n/i18n';
import type { Screen } from '../../../core/screen/screen-prefs';
import { ScreenState } from '../../../core/screen/screen.state';
import type { CountStore } from '../../../data/count.store';
import { TurnoutStore } from '../../../data/turnout.store';
import { timeLeft } from '../../../domain/interim/interim';
import { BootFlag } from '../../../shared/motion/boot';
import { IconComponent, IconName } from '../../../shared/ui/icon.component';
import { Kpi, KpiTileComponent } from '../../../shared/ui/kpi-tile.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { DetailState } from '../detail/detail.state';
import { CountStart } from '../interim/count-start.state';
import { cueSecs } from '../interim/interim-cue.model';

interface Go {
  readonly screen: Screen;
  readonly icon: IconName;
  readonly label: string;
  readonly desc: string;
}

const LINKS: readonly Go[] = [
  { screen: 'compare', icon: 'trend', label: 'goStats', desc: 'goStatsD' },
  { screen: 'tv', icon: 'tv', label: 'goTv', desc: 'goTvD' },
];
const WALL: Go = { screen: 'wall', icon: 'ballot', label: 'goWall', desc: 'goWallD' };
const WINNERS: Go = { screen: 'winners', icon: 'medal', label: 'goWin', desc: 'goWinD' };

@Component({
  selector: 'section.cc-kpis',
  imports: [IconComponent, KpiTileComponent, TPipe],
  template: `<div class="mj-glass mj-tile k1" [kpi]="pop" [value]="popValue()" fig="kpi.population"></div>
    @for (g of links(); track g.screen) {
    @let shut = g.screen === 'wall' && !clock.counting();
    @let left = shut ? timer() : null;
    <button class="mj-glass mj-kpi cc-go" type="button" [class.soon]="left !== null" [disabled]="shut" [attr.data-go]="g.screen" (click)="screen.show(g.screen)">
      <span class="holo"></span><span class="ghost"><svg [mjIcon]="g.icon"></svg></span>
      <span class="top"><span class="mj-kpi-header">{{ g.label | t }}</span><span class="cc-go-ic"><svg [mjIcon]="g.icon"></svg></span></span>
      <span class="foot"><span class="cc-go-d">{{ (left !== null ? 'goWallIn' : shut ? 'goWallShut' : g.desc) | t }}</span>
        @if (left !== null) {<b class="cc-go-t">{{ left }}</b>} @else if (!shut) {<span class="cc-go-cta"><svg class="cc-go-arr" [mjIcon]="'next'"></svg></span>}</span>
    </button>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpisComponent {
  protected readonly screen = inject(ScreenState);
  protected readonly clock = inject(ServerClock);
  private readonly toCount = inject(CountStart).left;
  protected readonly timer = computed(() => {
    const l = this.toCount();
    return l === null ? null : timeLeft(cueSecs(l) * 1000);
  });
  private readonly detail = inject(DetailState);
  private readonly injector = inject(Injector);
  private readonly count = signal<CountStore | null>(null);
  private readonly stats = inject(TurnoutStore);
  private readonly instant = !inject(BootFlag).first;
  protected readonly popValue = computed(() => {
    const n = this.stats.national();
    return n.unread.includes('population') ? null : n.population;
  });
  protected readonly pop: Kpi = {
    label: t('population'),
    icon: 'people',
    ring: 100,
    ringColor: 'var(--data-cyan)',
    foot: t('base'),
    spark: new Array<number>(14).fill(0),
    instant: this.instant,
  };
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
