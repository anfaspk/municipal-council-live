import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { fmt, pct, pts } from '../../../domain/format';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { CmpTPipe } from '../cmp-t.pipe';
import type { ElRow, ElView } from '../compare.model';

const LABEL: Record<ElRow['key'], string> = {
  registered: 'cmpRegistered',
  voted: 'cmpVoted',
  not: 'cmpNotVoted',
};
const LABEL_NOW: typeof LABEL = { ...LABEL, voted: 'cmpVotedNow', not: 'cmpNotVotedNow' };

@Component({
  selector: 'div[cmpTerms]',
  imports: [CmpTPipe, GlyphComponent, LiveTextDirective],
  host: { class: 'cmp-terms' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (v of views(); track v.code; let i = $index) {
    @let run = live() && v.current;
    <article class="cmp-term" [style.--c]="v.color">
      <h3 class="cmp-term-h"><b [attr.data-fig]="'cmp.' + v.code + '.year'">{{ v.label }}</b>@if (!v.termShown) {<span>{{ 'cmpNth-' + v.term | cmpT }}</span>}@if (run) {<span class="cmp-ec-live"><i aria-hidden="true"></i>{{ 'cmpLive' | cmpT }}</span>}</h3>
      @if (v.vs !== null && v.delta !== null) {<p class="cmp-term-d" [class.up]="v.delta > 0" [class.down]="v.delta < 0"><i class="cmp-arrow" aria-hidden="true"></i><b [mjLive]="pts(v.delta)"></b><span class="mj-sr">{{ 'cmpPtsUnit' | cmpT }} {{ 'cmpVs' | cmpT: { y: v.vs } }}</span><em aria-hidden="true" [style.--c]="views()[i - 1]?.color">{{ v.vs }}</em></p>}
      <p class="cmp-term-t"><b [attr.data-fig]="'cmp.' + v.code + '.turnout'" [mjLive]="part(v.turnout)"></b><span>{{ (run ? 'cmpTurnoutNow' : 'cmpTurnout') | cmpT }}</span></p>
      <p class="cmp-term-n"><span>{{ 'cmpNotVoted' | cmpT }}</span><b [mjLive]="part(v.notShare)"></b></p>
      <div class="cmp-split" [class.empty]="!v.has" aria-hidden="true"><i [style.--k]="v.fill"></i></div>
      @if (run && at(); as t) {<p class="cmp-term-p">{{ 'cmpLiveAt' | cmpT: { t: t } }}@if (gain(); as g) {<b class="cmp-term-g">{{ 'cmpLiveGain' | cmpT: { n: fmt(g.votes), t: g.since } }}</b>}</p>}
      <dl>@for (r of v.rows; track r.key) {<div [class]="'cmp-term-r ' + r.key"><dt><i aria-hidden="true"></i>{{ (run ? labelNow : label)[r.key] | cmpT }}</dt><dd [attr.data-fig]="'cmp.' + v.code + '.' + r.key" [mjLive]="r.count === null ? ('cmpNoData' | cmpT) : fmt(r.count)"></dd></div>}</dl>
      @if (v.has) {
        <p class="cmp-term-s"><span class="m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }} <b [mjLive]="part(v.men)"></b></span><span class="f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }} <b [mjLive]="part(v.women)"></b></span></p>
        @if (v.peak) {<p class="cmp-term-p">{{ 'cmpPeak' | cmpT: { h: v.peak } }}</p>}
      } @else {<p class="cmp-term-p">{{ 'cmpNoVote' | cmpT }}</p>}
    </article>
  }`,
})
export class CmpTermsComponent {
  readonly views = input.required<readonly ElView[]>();
  readonly live = input(false);
  readonly at = input<string | null>(null);
  readonly gain = input<{ votes: number; since: string } | null>(null);
  protected readonly label = LABEL;
  protected readonly labelNow = LABEL_NOW;
  protected readonly fmt = fmt;
  protected readonly pts = pts;
  protected part(v: number | null): string {
    return v === null ? '—' : pct(v);
  }
}
