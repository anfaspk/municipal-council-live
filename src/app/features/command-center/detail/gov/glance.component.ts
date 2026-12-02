import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../../domain/format';
import { BANDS } from '../../../../domain/stats/turnout';
import { ChartDirective } from '../charts/chart-tip';
import { dt } from '../detail-strings';
import { DtTPipe } from '../dt-t.pipe';
import { Glance } from './gov.model';
import { DigitsPipe } from '../../../../shared/ui/format.pipes';

@Component({
  selector: 'div.dt-glance',
  imports: [ChartDirective, DtTPipe, DigitsPipe],
  template: `@let m = model();
<div class="dt-gn-bar" [dtChart]="summary()" [dtTips]="tips()" #c="dtChart">
  @for (s of m.strip.segs; track s.band; let i = $index) {
    <span class="dt-gn-seg" [class]="s.band" [class.on]="c.active() === i" [attr.data-i]="i" [style.--x]="s.x" [style.--w]="s.w"><b class="mj-num">{{ s.n | digits }}</b></span>
  }
</div>
<ul class="dt-gn-key" aria-hidden="true">
  @for (b of bands; track b) {<li><i class="mj-sw" [class]="b"></i>{{ 'dtZone.' + b | dtT }}</li>}
</ul>
@if (m.peak; as p) {
  <div class="dt-fact peak"><span class="dt-fact-k">{{ 'dtPeakH' | dtT }}</span><b class="dt-fact-n mj-num">{{ p.h }}</b><span class="dt-fact-v">{{ 'dtVotesN' | dtT: { n: fmt(p.v) } }}</span></div>
}`,
  host: { '[class.dt-gn-empty]': '!model().strip.total' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlanceComponent {
  readonly model = input.required<Glance>();
  protected readonly bands = BANDS;
  protected readonly fmt = fmt;
  protected readonly tips = computed(() =>
    this.model().strip.segs.map((s) => dt('dtTipStripW', { b: dt('dtBand.' + s.band), n: s.n })),
  );
  protected readonly summary = computed(() => {
    const s = this.model().strip,
      c = s.counts;
    return dt('dtSumStripW', { n: s.total, l: c.low, m: c.mid, h: c.high });
  });
}
