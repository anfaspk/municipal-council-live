import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { FlowFollowComponent } from '../flow/flow-follow.component';
import { FlowSinceComponent } from '../flow/flow-since.component';
import { PhOldSheetComponent } from './ph-old-sheet.component';

@Component({
  selector: 'div[phKept]',
  imports: [FlowFollowComponent, FlowSinceComponent, PhOldSheetComponent],
  host: { class: 'ph-kept fl-shell' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i phOldSheet hidden></i>@if (part() === 'since') {<div flSince (said)="said.emit($event)"></div>} @else {@defer (on immediate) {<section flFollow></section>} @error {}}`,
})
export class PhKeptComponent {
  readonly part = input.required<'since' | 'follow'>();
  readonly said = output<string>();
}
