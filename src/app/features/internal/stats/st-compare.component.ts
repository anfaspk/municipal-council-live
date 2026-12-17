import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { FmtPipe } from '../../../shared/ui/format.pipes';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { ranksOf, sexesOf } from './ds-charts';
import { focusOf } from './ds.view';
import { StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'section[stRank]',
  imports: [StTPipe],
  host: { class: 'st-card st-rank' },
  template: `@let isDis = state.tab() === 'dis';
    <header class="st-ch">
      <h3>{{ (isDis ? 'stRankDis' : 'stRankYear') | stT }}</h3>
      <span class="avg"><i aria-hidden="true"></i>{{ 'stAvg' | stT: { p: ranks().avg } }}</span>
    </header>
    <ol class="st-ranks" [style.--a]="ranks().avgK">
      @for (r of ranks().rows; track r.id) {
        <li [class.on]="state.litOn() === r.id" [class.up]="r.up">
          <button type="button" [attr.aria-pressed]="state.litOn() === r.id" [attr.aria-label]="r.aria" (click)="state.pick(r.id)">
            <span class="n"><i [class]="r.tone" aria-hidden="true"></i>{{ r.name }}</span>
            <span class="bar" aria-hidden="true"><i [class]="r.tone" [style.--k]="r.k"></i></span>
            <b class="mj-num" aria-hidden="true">{{ r.turn }}</b>
          </button>
        </li>
      } @empty {
        <li class="st-none">{{ 'stNone' | stT }}</li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StRankComponent {
  protected readonly state = inject(StatsState);
  protected readonly ranks = computed(() => {
    const d = this.state.data();
    return d ? ranksOf(d) : { rows: [], avg: '—', avgK: 0 };
  });
}

@Component({
  selector: 'section[stSexes]',
  imports: [FmtPipe, GlyphComponent, StTPipe],
  host: { class: 'st-card st-sexes' },
  template: `@if (focus(); as f) {
      <header class="st-ch">
        <h3>{{ 'stSexes' | stT }}</h3>
      </header>
      <div class="st-turns">
        <span class="m"><span mjGlyph="m"></span>{{ 'stTurnM' | stT: { p: f.turnM } }}</span>
        <span class="f"><span mjGlyph="f"></span>{{ 'stTurnF' | stT: { p: f.turnF } }}</span>
      </div>
      @for (s of f.splits; track s.key) {
        <div class="st-split">
          <span class="l">{{ s.label }}</span>
          <span class="mm mj-num">{{ s.m | fmt }}</span>
          <span class="sb" role="img" [attr.aria-label]="s.label + ': ' + ('stMF' | stT: { m: (s.m | fmt), f: (s.f | fmt) })"
            ><i class="m" [style.--k]="s.pm"></i><i class="f" [style.--k]="s.pf"></i
          ></span>
          <span class="ff mj-num">{{ s.f | fmt }}</span>
        </div>
      }
    }
    <h4 class="st-bfh">{{ (state.tab() === 'dis' ? 'stBflyDis' : 'stBflyYear') | stT }}</h4>
    <div class="st-bfkey" aria-hidden="true">
      <span class="m"><span mjGlyph="m"></span>{{ 'stVM' | stT }}</span>
      <span class="f"><span mjGlyph="f"></span>{{ 'stVF' | stT }}</span>
    </div>
    <ol class="st-bfly">
      @for (r of rows(); track r.id) {
        <li [class.on]="state.litOn() === r.id" [attr.aria-label]="r.aria">
          <span class="v m mj-num" aria-hidden="true">{{ r.m }}</span>
          <span class="bm" aria-hidden="true"><i [style.--k]="r.km"></i></span>
          <span class="n" aria-hidden="true">{{ r.name }}</span>
          <span class="bf" aria-hidden="true"><i [style.--k]="r.kf"></i></span>
          <span class="v f mj-num" aria-hidden="true">{{ r.f }}</span>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StSexesComponent {
  protected readonly state = inject(StatsState);
  protected readonly focus = computed(() => {
    const d = this.state.data();
    return d ? focusOf(d, this.state.litOn()) : null;
  });
  protected readonly rows = computed(() => {
    const d = this.state.data();
    return d ? sexesOf(d) : [];
  });
}
