import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { LiveTextDirective } from '../../motion/live.directive';

export interface PhoneTableRow {
  id: string;
  name: string;
  cells: readonly string[];
  dot?: string;
  pill?: 'low' | 'mid' | 'high';
  figs?: readonly string[];
}

@Component({
  selector: 'div[mjTable]',
  imports: [LiveTextDirective],
  styleUrl: './phone-table.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-ptable' },
  template: `<table><caption class="mj-sr">{{ caption() }}</caption><thead><tr>@for (h of heads(); track $index) {<th scope="col">{{ h }}</th>}</tr></thead><tbody>@for (r of rows(); track r.id) {<tr [class.go]="canPick()" (click)="canPick() && pick.emit(r.id)"><th scope="row"><span class="mj-ptable-n">@if (r.dot) {<i class="mj-ptable-dot" [style.--dot]="r.dot"></i>}@if (canPick()) {<button type="button" class="mj-ptable-b">{{ r.name }}</button>} @else {{{ r.name }}}</span></th>@for (c of r.cells; track $index) {<td>@if ($first && r.pill) {<span class="mj-ptable-pill" [class]="r.pill" [attr.data-fig]="r.figs?.[$index]" [mjLive]="c"></span>} @else {<span [attr.data-fig]="r.figs?.[$index]" [mjLive]="c"></span>}</td>}</tr>}</tbody></table>`,
})
export class PhoneTableComponent {
  readonly caption = input.required<string>();
  readonly heads = input.required<readonly string[]>();
  readonly rows = input.required<readonly PhoneTableRow[]>();
  readonly canPick = input(false);
  readonly pick = output<string>();
}
