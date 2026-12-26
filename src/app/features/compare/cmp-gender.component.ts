import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { pct, pts } from '../../domain/format';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpColsComponent } from './cmp-cols.component';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { genderColumns, sexTiles } from './compare-panels.model';

@Component({
  selector: 'section[cmpGender]',
  imports: [LiveTextDirective, CmpTPipe, GlyphComponent, IconComponent, CmpColsComponent],
  template: `<header class="cmp-ch">
      <div class="cmp-cht">
        <span class="cmp-ic" aria-hidden="true"><svg [mjIcon]="'people'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'cmpGenderT' | cmpT }}</h3>
          <p class="mj-panel-title">{{ 'cmpGenderS' | cmpT }}</p>
        </div>
      </div>
      <div class="cmp-key">
        <span class="m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }}</span>
        <span class="f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }}</span>
      </div>
    </header>
    <div cmpCols [chart]="chart()" [aria]="aria"></div>
    <div class="cmp-sxt">
      @for (t of tiles(); track t.who) {
        <div class="cmp-sxt-i" [class.m]="t.who === 'm'" [class.f]="t.who === 'f'">
          <span class="cmp-sxt-h"><span [mjGlyph]="t.who"></span>{{ (t.who === 'm' ? 'cmpMenTurnout' : 'cmpWomenTurnout') | cmpT }}</span>
          <b [attr.data-fig]="'cmp.sex.' + t.who" [mjLive]="t.turnout === null ? '—' : pct(t.turnout)"></b>
          <small>
            {{ t.label }}
            @if (t.delta !== null) {
              · <span class="cmp-sxt-d" [class.up]="t.delta > 0" [class.down]="t.delta < 0">{{ pts(t.delta) }} {{ 'cmpPtsUnit' | cmpT }}</span>
              {{ 'cmpVs' | cmpT: { y: t.vs ?? '' } }}
            }
          </small>
        </div>
      }
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpGenderComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly aria = cmp('cmpGenderAria');
  protected readonly chart = computed(() => genderColumns(this.els()));
  protected readonly tiles = computed(() => sexTiles(this.els()));
  protected readonly pct = pct;
  protected readonly pts = pts;
}
