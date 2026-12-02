import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { fmt, pct, pctSign, pts } from '../../domain/format';
import { DigitsPipe } from '../../shared/ui/format.pipes';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { CmpTPipe } from './cmp-t.pipe';
import { ElRow, ElView } from './compare.model';

const LABEL: Record<ElRow['key'], string> = {
  registered: 'cmpRegistered',
  voted: 'cmpVoted',
  not: 'cmpNotVoted',
};

@Component({
  selector: 'section[cmpCards]',
  imports: [CmpTPipe, DigitsPipe, GlyphComponent],
  host: { '[style.--n]': 'views().length' },
  template: `@for (v of views(); track v.code; let i = $index) {
    <article class="mj-glass cmp-el-card" [class.now]="v.current" [style.--c]="v.color" [style.--i]="i">
      <header class="cmp-ec-head">
        <span class="cmp-ec-year" [attr.data-fig]="'cmp.' + v.code + '.year'">{{ v.year | digits }}</span>
        <span class="cmp-ec-term">{{ 'cmpTerm' | cmpT: { n: v.term } }}</span>
        @if (v.current) {
          <span class="cmp-ec-now">{{ 'cmpCurrent' | cmpT }}</span>
        }
        @if (v.vs === null) {
          <span class="cmp-delta">{{ 'cmpFirst' | cmpT }}</span>
        } @else if (v.delta === null) {
          <span class="cmp-delta">{{ 'cmpVs' | cmpT: { y: v.vs } }}</span>
        } @else {
          <span class="cmp-delta" [class.up]="v.delta > 0" [class.down]="v.delta < 0" [class.good]="v.delta > 0" [class.bad]="v.delta < 0">
            <i class="cmp-arrow" aria-hidden="true"></i><b>{{ pts(v.delta) }}</b> {{ 'cmpPtsUnit' | cmpT }} {{ 'cmpVs' | cmpT: { y: v.vs } }}
          </span>
        }
      </header>
      <div class="cmp-ec-hero">
        <p class="cmp-ec-pct main">
          <b [attr.data-fig]="'cmp.' + v.code + '.turnout'">{{ v.turnout === null ? '—' : pct(v.turnout) }}</b>
          <span>{{ 'cmpTurnout' | cmpT }}</span>
        </p>
        <p class="cmp-ec-pct rest">
          <b>{{ v.notShare === null ? '—' : pct(v.notShare) }}</b>
          <span>{{ 'cmpNotVoted' | cmpT }}</span>
        </p>
      </div>
      <div class="cmp-split" [class.empty]="!v.has" aria-hidden="true"><i [style.--k]="v.fill"></i></div>
      <dl class="cmp-ec-rows">
        @for (r of v.rows; track r.key) {
          <div [class]="'cmp-ec-row ' + r.key">
            <dt><i aria-hidden="true"></i>{{ label[r.key] | cmpT }}</dt>
            <dd class="cmp-ec-n" [attr.data-fig]="'cmp.' + v.code + '.' + r.key">{{ r.count === null ? ('cmpNoData' | cmpT) : fmt(r.count) }}</dd>
            <dd class="cmp-ec-ch" [class.up]="(r.change ?? 0) > 0" [class.down]="(r.change ?? 0) < 0" [class.good]="r.tone === 'good'" [class.bad]="r.tone === 'bad'">
              @if (r.change !== null) {
                <i class="cmp-arrow" aria-hidden="true"></i>{{ pts(r.change) + sign }}
              }
            </dd>
          </div>
        }
      </dl>
      @if (v.has) {
        <footer class="cmp-ec-foot">
          <span class="cmp-sx m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }} <b>{{ v.men === null ? '—' : pct(v.men) }}</b></span>
          <span class="cmp-sx f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }} <b>{{ v.women === null ? '—' : pct(v.women) }}</b></span>
          @if (v.peak) {
            <span class="cmp-peak" [title]="v.lastVote ? ('cmpLastVote' | cmpT: { t: v.lastVote }) : ''">{{ 'cmpPeak' | cmpT: { h: v.peak } }}</span>
          }
        </footer>
      } @else {
        <p class="cmp-ec-foot">{{ 'cmpNoVote' | cmpT }}</p>
      }
    </article>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpCardsComponent {
  readonly views = input.required<readonly ElView[]>();
  protected readonly label = LABEL;
  protected readonly sign = pctSign();
  protected readonly pct = pct;
  protected readonly pts = pts;
  protected readonly fmt = fmt;
}
