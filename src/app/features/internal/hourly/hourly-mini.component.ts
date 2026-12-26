import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { Comparison } from '../../../domain/compare/compare';
import { HourlyChartComponent } from './hourly-chart.component';
import { hourlyClock } from './hourly-clock';
import { hvT } from './hourly-strings';
import { byYear, hourlyOf, liveIndex, recentOf } from './hourly.model';
import { colsOf, legendOf, miniOf } from './hourly.view';
import { LiveCompareStore, LiveLoad, livePlace } from './live-compare.store';

interface Held {
  data: Comparison | null;
  wait: boolean;
}

@Component({
  selector: 'div[mfHvMini]',
  imports: [HourlyChartComponent],
  host: { class: 'mf-hvm', '[class.is-wait]': 'held().wait', '[attr.aria-busy]': 'held().wait' },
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

  protected readonly held = linkedSignal<{ data: Comparison | null; load: LiveLoad }, Held>({
    source: () => ({ data: this.store.data(), load: this.store.load() }),
    computation: ({ data, load }, was) =>
      data || load !== 'loading' || !was?.value.data
        ? { data, wait: false }
        : { data: was.value.data, wait: true },
  });
  private readonly els = computed(() => recentOf(byYear(this.held().data?.elections ?? [])));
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
