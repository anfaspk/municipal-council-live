import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { placesOf, StSortKey } from './ds-charts-more';
import { stT, StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'section[stPlaces]',
  imports: [StTPipe],
  host: { class: 'st-card st-places', '[attr.aria-label]': 'title()' },
  template: `@let isDis = state.tab() === 'dis';
    @let s = state.sort();
    <header class="st-ch">
      <h3>{{ title() }}</h3>
    </header>
    @if (state.places.load() === 'ready') {
      <div class="st-tblw">
        <table class="st-tbl">
          <thead>
            <tr>
              @for (c of cols(); track c.key) {
                <th scope="col" [class.num]="c.key !== 'order'" [attr.aria-sort]="s.key === c.key ? (s.down ? 'descending' : 'ascending') : null">
                  <button type="button" [class.on]="s.key === c.key" (click)="state.sortBy(c.key)">
                    {{ c.label }}
                    @if (s.key === c.key) {
                      <span class="ar" aria-hidden="true">{{ s.down ? '▾' : '▴' }}</span>
                    }
                  </button>
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.at.scope + r.at.id) {
              <tr [class.here]="r.here" [class.none]="r.none">
                <th scope="row">
                  <button type="button" [attr.aria-current]="r.here ? 'true' : null" (click)="state.drill(r.at)">
                    {{ r.name }}
                  </button>
                </th>
                @if (isDis) {
                  <td class="num mj-num">{{ r.c }}</td>
                }
                <td class="num mj-num">{{ r.r }}</td>
                @if (isDis) {
                  <td class="num mj-num">{{ r.reg }}</td>
                }
                <td class="num mj-num">{{ r.v }}</td>
                <td class="num turn">
                  <span class="mj-num">{{ r.turn }}</span>
                  <span class="bar" aria-hidden="true"><i [style.--k]="r.k"></i></span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="st-none">{{ (state.places.load() === 'failed' ? 'stFailed' : 'stLoading') | stT }}</p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StPlacesComponent {
  protected readonly state = inject(StatsState);
  protected readonly title = computed(() =>
    stT(this.state.gov() === null ? 'stPlacesGov' : 'stPlacesWil'),
  );
  protected readonly cols = computed(() => {
    const dis = this.state.tab() === 'dis',
      col = (key: StSortKey, label: string) => ({ key, label: stT(label) });
    return [
      col('order', this.state.gov() === null ? 'stGov' : 'stWil'),
      ...(dis ? [col('c', 'stC')] : []),
      col('r', 'stR'),
      ...(dis ? [col('reg', 'stRegRate')] : []),
      col('v', 'stV'),
      col('turn', 'stTurn'),
    ];
  });
  protected readonly rows = computed(() =>
    placesOf(this.state.places.rows(), this.state.at(), this.state.sort()),
  );
}
