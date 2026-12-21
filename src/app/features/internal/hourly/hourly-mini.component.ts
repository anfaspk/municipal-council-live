import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { HourlyChartComponent } from './hourly-chart.component';
import { hourlyClock } from './hourly-clock';
import { hvT } from './hourly-strings';
import { byYear, hourlyOf, liveIndex, recentOf } from './hourly.model';
import { colsOf, legendOf, miniOf } from './hourly.view';
import { LiveCompareStore, livePlace } from './live-compare.store';

@Component({
  selector: 'div[mfHvMini]',
  imports: [HourlyChartComponent],
  host: { class: 'mf-hvm' },
  template: `@let v = x();
    @if (v && v.series.length) {
      <div class="mf-hvtop">
        <ul class="mf-hvleg" dir="ltr" aria-hidden="true">
          @for (l of legend(); track l.e) {
            <li class="mj-num" [class]="l.e"><i></i>{{ l.label }}</li>
          }
        </ul>
        @if (mini()?.badge; as b) {
          <b class="mf-hvbadge mj-num" [class]="b.e">{{ b.text }}</b>
        }
      </div>
      <div mfHvChart [cols]="cols()" [at]="v.last"></div>
      @if (mini()?.foot; as f) {
      }
    } @else {
      <p class="mf-hvnote">
        {{
          mf(
            store.load() === 'failed' ? 'hvFailed' : store.load() === 'ready' ? 'hvNone' : 'hvLoading'
          )
        }}
      </p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyMiniComponent {
  readonly gov = input<number | null>(null);

  protected readonly mf = hvT;
  protected readonly store = inject(LiveCompareStore);
  private readonly clock = hourlyClock();

  private readonly els = computed(() => recentOf(byYear(this.store.data()?.elections ?? [])));
  protected readonly x = computed(() => {
    const els = this.els();
    return els.length ? hourlyOf(els, liveIndex(els, this.clock.year()), this.clock.day()) : null;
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

  constructor() {
    effect(() => {
      const g = this.gov();
      untracked(() => this.store.watch(livePlace(g)));
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(undefined));
  }
}
