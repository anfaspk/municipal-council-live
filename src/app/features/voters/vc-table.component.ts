import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { VcTable } from './voters-tables';

@Component({
  selector: 'div[vcTable]',
  host: {
    class: 'vc-tscroll',
    tabindex: '0',
    role: 'region',
    '[attr.aria-label]': 'caption()',
  },
  template: `@let t = table();
    <table class="vc-table">
      <caption class="mj-sr">{{ caption() }}</caption>
      <thead>
        <tr>
          @for (c of t.cols; track $index; let first = $first) {
            <th scope="col" [class.num]="!first" [style.--c]="c.color || null">
              @if (c.color) {
                <i></i>
              }
              {{ c.text }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (r of t.rows; track r.key; let i = $index) {
          <tr [class.mark]="r.mark" [style.--i]="i">
            <th scope="row" [style.--c]="r.color || null">
              @if (r.color) {
                <i></i>
              }
              <span>{{ r.head }}</span>
            </th>
            @for (v of r.cells; track $index) {
              <td class="num">{{ v }}</td>
            }
          </tr>
        }
      </tbody>
      @if (t.foot; as f) {
        <tfoot>
          <tr>
            <th scope="row">{{ f.head }}</th>
            @for (v of f.cells; track $index) {
              <td class="num">{{ v }}</td>
            }
          </tr>
        </tfoot>
      }
    </table>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcTableComponent {
  readonly table = input.required<VcTable>();
  readonly caption = input('');
}
