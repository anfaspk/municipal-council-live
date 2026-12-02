import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection, UnitRow, UnitSort } from '../../domain/compare/compare';
import { name, pct, pts } from '../../domain/format';
import { regionName, WILAYAT } from '../../domain/places/places';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpTPipe } from './cmp-t.pipe';
import { colorOf, labelOf } from './compare.model';

@Component({
  selector: 'section[cmpUnits]',
  imports: [CmpTPipe, IconComponent],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ (kind() === 'gov' ? 'cmpUnitsGov' : 'cmpUnitsWil') | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpUnitsS' | cmpT }}</p>
      </div>
      <div class="cmp-tabs" role="group" [attr.aria-label]="'cmpSortBy' | cmpT">
        @for (s of sorts; track s.id) {
          <button type="button" [attr.aria-pressed]="sort() === s.id" (click)="sortChange.emit(s.id)">{{ s.key | cmpT }}</button>
        }
      </div>
    </header>
    <div class="cmp-tscroll">
      <table class="cmp-table">
        <thead>
          <tr>
            <th scope="col">{{ 'cmpPlaceCol' | cmpT }}</th>
            @for (e of els(); track e.code) {
              <th scope="col" class="num" [style.--c]="color(e)"><i></i>{{ elLabel(e) }}</th>
            }
            <th scope="col" class="num">{{ 'cmpChange' | cmpT }}</th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.id; let i = $index) {
            <tr [style.--i]="i">
              <th scope="row">
                <button type="button" class="cmp-go" [attr.aria-label]="'cmpOpen' | cmpT: { n: placeOf(r) }" (click)="open.emit(r.id)">
                  <span>{{ placeOf(r) }}</span><svg class="cmp-go-i mj-turn" [mjIcon]="'prev'"></svg>
                </button>
              </th>
              @for (c of r.cells; track c.code) {
                <td class="num cell" [class.none]="c.turnout === null" [style.--c]="'var(--cmp-e' + c.code.slice(2) + ')'" [style.--k]="heat(c.turnout)">
                  {{ c.turnout === null ? '—' : pct(c.turnout) }}
                </td>
              }
              <td class="num delta" [class.up]="(r.delta ?? 0) > 0" [class.down]="(r.delta ?? 0) < 0">
                {{ r.delta === null ? '—' : pts(r.delta) }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpUnitsComponent {
  readonly kind = input.required<'gov' | 'wil'>();
  readonly els = input.required<readonly CmpElection[]>();
  readonly rows = input.required<readonly UnitRow[]>();
  readonly sort = input<UnitSort>('order');
  readonly sortChange = output<UnitSort>();
  readonly open = output<number>();

  protected readonly sorts: readonly { id: UnitSort; key: string }[] = [
    { id: 'order', key: 'cmpSortOrder' },
    { id: 'last', key: 'cmpSortLast' },
    { id: 'delta', key: 'cmpSortDelta' },
  ];
  protected readonly pct = pct;
  protected readonly pts = pts;
  protected elLabel(e: CmpElection): string {
    return labelOf(e);
  }
  protected color(e: CmpElection): string {
    return colorOf(e.code);
  }
  private readonly top = computed(() =>
    Math.max(1, ...this.rows().flatMap((r) => r.cells.map((c) => c.turnout ?? 0))),
  );
  protected heat(t: number | null): number {
    return t === null ? 0 : Math.round((t / this.top()) * 100) / 100;
  }
  protected placeOf(r: UnitRow): string {
    if (this.kind() === 'gov') return regionName(r.id) || r.ar;
    return name(WILAYAT.find((w) => w.id === r.id)) || r.ar;
  }
}
