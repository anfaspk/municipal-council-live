import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { DataTable } from './compare-panels.model';

@Component({
  selector: 'div[cmpDataTable]',
  imports: [LiveTextDirective],
  host: {
    class: 'cmp-tscroll cmp-dtable',
    tabindex: '0',
    role: 'region',
    '[attr.aria-label]': 'caption()',
  },
  template: `<table class="cmp-table">
    <caption class="mj-sr">{{ caption() }}</caption>
    <thead>
      <tr>
        @for (c of table().cols; track $index; let first = $first) {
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
      @for (r of table().rows; track r.key; let i = $index) {
        <tr [style.--i]="i">
          <th scope="row" class="cmp-dth">{{ r.head }}</th>
          @for (v of r.cells; track $index) {
            <td class="num" [mjLive]="v"></td>
          }
        </tr>
      }
    </tbody>
  </table>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpDataTableComponent {
  readonly table = input.required<DataTable>();
  readonly caption = input('');
}
