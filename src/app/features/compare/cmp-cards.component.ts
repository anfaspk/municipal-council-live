import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, pct, pctSign, pts } from '../../domain/format';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { CmpTPipe } from './cmp-t.pipe';
import { ElRow, ElView } from './compare.model';

const LABEL: Record<ElRow['key'], string> = {
  registered: 'cmpRegistered',
  voted: 'cmpVoted',
  not: 'cmpNotVoted',
};
const LABEL_NOW: Record<ElRow['key'], string> = {
  ...LABEL,
  voted: 'cmpVotedNow',
  not: 'cmpNotVotedNow',
};

function liveGroup(): CountUpGroup {
  const g = new CountUpGroup();
  g.live = true;
  return g;
}

@Component({
  selector: 'section[cmpCards]',
  imports: [CmpTPipe, GlyphComponent, CountUpDirective],
  providers: [{ provide: CountUpGroup, useFactory: liveGroup }],
  host: { '[style.--n]': 'views().length' },
  template: `@for (v of views(); track v.code; let i = $index) {
    @let run = live() && v.current;
    <article class="mj-glass cmp-el-card" [class.now]="v.current" [class.live]="run" [style.--c]="v.color" [style.--i]="i">
      <header class="cmp-ec-head">
        <span class="cmp-ec-year" [attr.data-fig]="'cmp.' + v.code + '.year'">{{ v.label }}</span>
        @if (!v.termShown) {
          <span class="cmp-ec-term">{{ 'cmpTerm' | cmpT: { n: v.term } }}</span>
        }
        @if (run) {
          <span class="cmp-ec-live"><i aria-hidden="true"></i>{{ 'cmpLive' | cmpT }}</span>
        } @else if (v.current) {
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
          @if (run && v.turnout !== null) {
            @for (k of key(); track k) {
              <b [attr.data-fig]="'cmp.' + v.code + '.turnout'" [mjCountUp]="v.turnout" countFormat="pct" [countDuration]="1200"></b>
            }
          } @else {
            <b [attr.data-fig]="'cmp.' + v.code + '.turnout'">{{ v.turnout === null ? '—' : pct(v.turnout) }}</b>
          }
          <span>{{ (run ? 'cmpTurnoutNow' : 'cmpTurnout') | cmpT }}</span>
        </p>
        <p class="cmp-ec-pct rest">
          <b>{{ v.notShare === null ? '—' : pct(v.notShare) }}</b>
          <span>{{ 'cmpNotVoted' | cmpT }}</span>
        </p>
      </div>
      <div class="cmp-split" [class.empty]="!v.has" aria-hidden="true"><i [style.--k]="v.fill"></i></div>
      @if (run && at(); as t) {
        <p class="cmp-ec-tick">
          <span>{{ 'cmpLiveAt' | cmpT: { t: t } }}</span>
          @if (gain(); as g) {
            <b class="cmp-ec-gain up good"><i class="cmp-arrow" aria-hidden="true"></i>{{ 'cmpLiveGain' | cmpT: { n: fmt(g.votes), t: g.since } }}</b>
          }
        </p>
      }
      <dl class="cmp-ec-rows">
        @for (r of v.rows; track r.key) {
          <div [class]="'cmp-ec-row ' + r.key">
            <dt><i aria-hidden="true"></i>{{ (run ? labelNow : label)[r.key] | cmpT }}</dt>
            @if (run && r.count !== null) {
              @for (k of key(); track k) {
                <dd class="cmp-ec-n" [attr.data-fig]="'cmp.' + v.code + '.' + r.key" [mjCountUp]="r.count" [countDuration]="1200"></dd>
              }
            } @else {
              <dd class="cmp-ec-n" [attr.data-fig]="'cmp.' + v.code + '.' + r.key">{{ r.count === null ? ('cmpNoData' | cmpT) : fmt(r.count) }}</dd>
            }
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
          <span>{{ 'cmpOfVoters' | cmpT }}</span>
          <span class="cmp-sx m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }} <b>{{ v.menPart === null ? '—' : pct(v.menPart) }}</b></span>
          <span class="cmp-sx f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }} <b>{{ v.womenPart === null ? '—' : pct(v.womenPart) }}</b></span>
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
  readonly live = input(false);
  readonly place = input('');
  readonly at = input<string | null>(null);
  readonly gain = input<{ votes: number; since: string } | null>(null);
  protected readonly key = computed(() => [this.place()]);
  protected readonly label = LABEL;
  protected readonly labelNow = LABEL_NOW;
  protected readonly sign = pctSign();
  protected readonly pct = pct;
  protected readonly pts = pts;
  protected readonly fmt = fmt;
}
