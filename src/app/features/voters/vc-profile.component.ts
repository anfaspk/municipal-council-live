import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { name, pctNum } from '../../domain/format';
import { VtProfile } from '../../domain/voters/voters-view';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcColsComponent } from './vc-cols.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTableComponent } from './vc-table.component';
import { VcViewComponent } from './vc-view.component';
import { vc } from './voters-strings';
import { profileChart, profileTable } from './voters-tables';

@Component({
  selector: 'section[vcProfile]',
  imports: [
    VcTPipe,
    IconComponent,
    GlyphComponent,
    VcColsComponent,
    VcTableComponent,
    VcViewComponent,
  ],
  template: `<header class="vc-ch">
      <div class="vc-cht">
        <span class="vc-ic" aria-hidden="true"><svg [mjIcon]="'gauge'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'vcProfT' | vcT }}</h3>
          <p class="mj-panel-title">{{ 'vcProfS' | vcT: { c: byName() } }}</p>
        </div>
      </div>
      <div class="vc-ch-end">
        <span class="vc-key m"><span class="vc-lg-g" mjGlyph="m"></span>{{ 'vcColOfMen' | vcT }}</span>
        <span class="vc-key f"><span class="vc-lg-g" mjGlyph="f"></span>{{ 'vcColOfWomen' | vcT }}</span>
        <span vcView [(table)]="table"></span>
      </div>
    </header>
    @if (table()) {
      <div vcTable [table]="rows()" [caption]="'vcProfT' | vcT"></div>
    } @else {
      <div vcCols [chart]="chart()" [aria]="aria()" [lit]="lit()" (pick)="pick.emit($event)"></div>
    }
    @if (gap(); as g) {
      <p class="vc-take" [class.f]="g.women"><i aria-hidden="true"></i>{{ g.text }}</p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcProfileComponent {
  readonly profile = input.required<VtProfile>();
  readonly byName = input('');
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly table = signal(false);
  protected readonly chart = computed(() => profileChart(this.profile()));
  protected readonly rows = computed(() => profileTable(this.profile(), this.lit()));
  protected readonly aria = computed(() => vc('vcProfS', { c: this.byName() }));
  protected readonly gap = computed(() => {
    let best: { d: number; n: string } | null = null;
    for (const r of this.profile().rows) {
      if (r.mk === null || r.fk === null) continue;
      const d = (r.fk - r.mk) * 100;
      if (!best || Math.abs(d) > Math.abs(best.d)) best = { d, n: name(r.type) };
    }
    if (!best || Math.abs(best.d) < 0.005) return null;
    return {
      women: best.d > 0,
      text: vc(best.d > 0 ? 'vcGapWomen' : 'vcGapMen', { n: best.n, p: pctNum(Math.abs(best.d)) }),
    };
  });
}
