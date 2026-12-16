import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../../../core/clock/server-clock.service';
import { TurnoutStore } from '../../../../data/turnout.store';
import { regionName } from '../../../../domain/places/places';
import { omanHours } from '../../../../domain/stats/hour-race';
import { IconComponent } from '../../../../shared/ui/icon.component';
import { mfT } from '../map-full-strings';
import { HourlyChartComponent } from './hourly-chart.component';
import { HourlyDialogComponent } from './hourly-dialog.component';
import { byYear, hourlyOf, liveIndex, recentOf } from './hourly.model';
import { colsOf, legendOf, miniOf } from './hourly.view';
import { LiveCompareStore } from './live-compare.store';

const TICK = 30 * 1000;

@Component({
  selector: 'section[mfHours]',
  imports: [HourlyChartComponent, HourlyDialogComponent, IconComponent],
  host: { class: 'mf-card mj-glass mf-hrs' },
  templateUrl: './hourly-card.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyCardComponent {
  readonly gov = input<number | null>(null);
  readonly place = input('');

  protected readonly mf = mfT;
  protected readonly store = inject(LiveCompareStore);
  private readonly clock = inject(ServerClock);
  private readonly stats = inject(TurnoutStore);
  private readonly tick = signal(0);
  protected readonly big = signal(false);
  protected readonly region = signal<number | null>(null);
  private readonly watched = computed(() => (this.big() ? this.region() : this.gov()));
  protected readonly bigPlace = computed(() => {
    const r = this.region();
    if (r === this.gov()) return this.place();
    return r === null ? mfT('national') : regionName(r);
  });

  protected readonly year = computed(() => Number(this.stats.year()) || 0);
  protected readonly voting = computed(() => this.clock.phase() === 'live' && !this.clock.closed());
  protected readonly dayClock = computed(() => {
    this.tick();
    this.store.data();
    if (this.clock.phase() !== 'live') return -1;
    return this.clock.closed() ? 24 : omanHours(this.clock.now());
  });
  protected readonly els = computed(() => byYear(this.store.data()?.elections ?? []));
  private readonly recent = computed(() => recentOf(this.els()));
  protected readonly x = computed(() => {
    const els = this.recent();
    return els.length ? hourlyOf(els, liveIndex(els, this.year()), this.dayClock()) : null;
  });
  protected readonly cols = computed(() => {
    const x = this.x();
    return x ? colsOf(x, false, x.top) : [];
  });
  protected readonly legend = computed(() => {
    const x = this.x();
    return x ? legendOf(x) : [];
  });
  protected readonly mini = computed(() => {
    const x = this.x();
    return x ? miniOf(x) : null;
  });

  protected openBig(): void {
    this.region.set(this.gov());
    this.big.set(true);
  }

  constructor() {
    effect(() => {
      const g = this.watched();
      untracked(() => this.store.watch(g));
    });
    const timer = setInterval(() => this.tick.update((n) => n + 1), TICK);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.store.watch(undefined);
    });
  }
}
