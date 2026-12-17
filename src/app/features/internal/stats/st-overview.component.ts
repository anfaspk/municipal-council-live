import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { listSep } from '../../../domain/locale';
import { donutOf, funnelOf, tilesOf } from './ds-charts';
import { factsOf } from './ds-charts-more';
import { StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'div[stOverview]',
  imports: [StTPipe],
  host: { class: 'st-overview' },
  template: `@let isDis = state.tab() === 'dis';
    <div class="st-tiles" [class.five]="tiles().length === 5">
      @for (k of tiles(); track k.key) {
        <div class="st-tile" [class]="k.key === 'nV' ? 'n' : k.key">
          <span class="l"><i aria-hidden="true"></i>{{ k.label }}</span>
          <b class="v mj-num" [attr.data-fig]="k.fig">{{ k.value }}</b>
          @if (k.k !== null) {
            <span class="m" aria-hidden="true"><i [style.--k]="k.k"></i></span>
          }
        </div>
      }
    </div>

    <section class="st-card st-funnel" [attr.aria-label]="'stFunnel' | stT">
      <header class="st-ch">
        <h3>{{ 'stFunnel' | stT }}</h3>
      </header>
      <ol class="st-steps">
        @for (s of funnel().steps; track s.key) {
          <li [class]="s.key">
            <span class="l">{{ s.label }}</span>
            <span class="bar" aria-hidden="true"><i [style.--k]="s.k"></i></span>
            <b class="mj-num">{{ s.value }}</b>
            <small class="mj-num">{{ s.share }}</small>
          </li>
        }
      </ol>
      <ul class="st-drops">
        @for (x of funnel().drops; track x.key) {
          <li [class]="x.key">
            <span class="l">{{ x.label }}</span>
            <b class="mj-num">{{ x.value }}</b>
            <small>{{ x.share }}</small>
          </li>
        }
      </ul>
    </section>

    <section class="st-card st-donut" [attr.aria-label]="(isDis ? 'stMixDis' : 'stMixYear') | stT">
      <header class="st-ch">
        <h3>{{ (isDis ? 'stMixDis' : 'stMixYear') | stT }}</h3>
      </header>
      @if (donut().slices.length) {
        <div class="st-ring" [class.long]="donut().slices.length > 8">
          <svg viewBox="0 0 200 200" role="img" [attr.aria-label]="donutAria()">
            @for (s of donut().slices; track s.id) {
              <path [attr.d]="s.d" [class]="s.tone" [class.on]="state.litOn() === s.id"></path>
            }
            <text x="100" y="96" class="tot mj-num">{{ donut().total }}</text>
            <text x="100" y="120" class="cap">{{ donut().label }}</text>
          </svg>
          <ul class="st-legend">
            @for (s of donut().slices; track s.id) {
              <li [class.on]="state.litOn() === s.id">
                <button type="button" [attr.aria-pressed]="state.litOn() === s.id" (click)="state.pick(s.id)">
                  <i [class]="s.tone" aria-hidden="true"></i>
                  <span class="l">{{ s.name }}</span>
                  <b class="mj-num">{{ s.share }}</b>
                </button>
              </li>
            }
          </ul>
        </div>
      } @else {
        <p class="st-none">{{ 'stNone' | stT }}</p>
      }
    </section>

    <section class="st-card st-facts" [attr.aria-label]="'stFacts' | stT">
      <header class="st-ch">
        <h3>{{ 'stFacts' | stT }}</h3>
      </header>
      <dl>
        @for (f of facts(); track f.key) {
          <div [class]="f.key">
            <dt>{{ f.label }}</dt>
            <dd>
              <b>{{ f.value }}</b><small class="mj-num">{{ f.sub }}</small>
            </dd>
          </div>
        } @empty {
          <p class="st-none">{{ 'stNone' | stT }}</p>
        }
      </dl>
    </section>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StOverviewComponent {
  protected readonly state = inject(StatsState);
  protected readonly tiles = computed(() => {
    const d = this.state.data();
    return d ? tilesOf(d) : [];
  });
  protected readonly funnel = computed(() => {
    const d = this.state.data();
    return d ? funnelOf(d) : { steps: [], drops: [] };
  });
  protected readonly donut = computed(() => {
    const d = this.state.data();
    return d ? donutOf(d) : { slices: [], total: '', label: '' };
  });
  protected readonly donutAria = computed(() =>
    this.donut()
      .slices.map((s) => s.name + ' ' + s.share)
      .join(listSep()),
  );
  protected readonly facts = computed(() => {
    const d = this.state.data();
    return d ? factsOf(d) : [];
  });
}
