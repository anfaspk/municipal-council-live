import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { dt } from '../detail-strings';
import { DtTPipe } from '../dt-t.pipe';
import { ChartDirective } from './chart-tip';
import { bandStripModel, StripPlace } from './band-strip.model';
import { DigitsPipe } from '../../../../shared/ui/format.pipes';

@Component({
  selector: 'div.dt-strip',
  imports: [ChartDirective, DtTPipe, DigitsPipe],
  template: `@let m = model();
<div class="dt-strip-bar" [dtChart]="summary()" [dtTips]="tips()" #c="dtChart">
  @for (s of m.segs; track s.band; let i = $index) {
    <span class="dt-seg" [class]="s.band" [class.on]="c.active() === i" [attr.data-i]="i" [style.--x]="s.x" [style.--w]="s.w"><b class="mj-num">{{ s.n | digits }}</b></span>
  }
</div>
<ul class="dt-gn-key" aria-hidden="true">
  @for (b of bands; track b) {<li><i class="mj-sw" [class]="b"></i>{{ 'dtZone.' + b | dtT }}</li>}
</ul>
<table class="mj-sr">
  <thead><tr><th scope="col">{{ 'dtTurnoutL' | dtT }}</th><th scope="col">{{ 'dtCountL' | dtT }}</th></tr></thead>
  <tbody>@for (b of bands; track b) {<tr><th scope="row">{{ 'dtBand.' + b | dtT }}</th><td>{{ m.counts[b] | digits }}</td></tr>}</tbody>
</table>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandStripComponent<K = number> {
  readonly places = input.required<readonly StripPlace<K>[]>();
  protected readonly bands = ['low', 'mid', 'high'] as const;
  protected readonly model = computed(() => bandStripModel(this.places()));
  protected readonly tips = computed(() =>
    this.model().segs.map((s) => dt('dtTipStrip', { b: dt('dtBand.' + s.band), n: s.n })),
  );
  protected readonly summary = computed(() => {
    const c = this.model().counts;
    return dt('dtSumStrip', { n: this.model().total, l: c.low, m: c.mid, h: c.high });
  });
}
