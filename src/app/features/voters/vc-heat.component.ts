import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { digits, hourStr, name } from '../../domain/format';
import { VtHeatRow, VtRange } from '../../domain/voters/voters-view';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf } from './voters.model';

@Component({
  selector: 'div[vcHeat]',
  imports: [VcTPipe],
  host: { class: 'vc-hm', '[style.--n]': 'hours().length' },
  template: `<div class="vc-hm-r head" aria-hidden="true">
      <span class="vc-hm-n"></span>
      <span class="vc-hm-cells" dir="ltr">
        @for (h of hours(); track h) {
          <span class="vc-hm-h">{{ h }}</span>
        }
      </span>
      <span class="vc-hm-pk">{{ 'vcPeak' | vcT }}</span>
    </div>
    @for (r of view(); track r.id) {
      <div class="vc-hm-r" [class.dim]="lit() !== null && lit() !== r.id">
        <button type="button" class="vc-hm-n" [attr.aria-pressed]="r.id === lit()" (click)="pick.emit(r.id)">
          <i [style.--c]="r.color"></i><span>{{ r.name }}</span>
        </button>
        <span class="vc-hm-cells" dir="ltr" role="list" [attr.aria-label]="r.name">
          @for (c of r.cells; track c.h) {
            <span
              class="vc-hm-c"
              role="listitem"
              [class.top]="c.top"
              [class.off]="c.off"
              [style.--c]="r.color"
              [style.--k]="c.k"
              [attr.title]="c.title"
              [attr.aria-label]="c.title"
              >{{ c.top ? c.share : '' }}</span
            >
          }
        </span>
        <span class="vc-hm-pk" [style.--c]="r.color">{{ r.peak }}</span>
      </div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcHeatComponent {
  readonly rows = input.required<readonly VtHeatRow[]>();
  readonly lit = input<number | null>(null);
  readonly range = input<VtRange | null>(null);
  readonly pick = output<number>();

  protected readonly hours = computed(() => (this.rows()[0]?.cells ?? []).map((c) => digits(c.h)));
  protected readonly view = computed(() => {
    const r = this.range();
    return this.rows().map((row) => {
      const n = name(row.type);
      return {
        id: row.type.id,
        name: n,
        color: colorOf(row.type.id),
        peak: row.top < 0 ? '—' : hourStr(row.cells[row.top]!.h),
        cells: row.cells.map((c, i) => {
          const share = shareOf(c.n, row.sum);
          return {
            h: c.h,
            k: c.k,
            top: i === row.top,
            off: !!r && (c.h < r.from || c.h > r.to),
            share,
            title: vc('vcHeatCell', { n, h: hourStr(c.h), p: share }),
          };
        }),
      };
    });
  });
}
