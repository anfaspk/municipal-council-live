import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { digits } from '../../../domain/format';

export interface PhoneSegItem {
  v: string;
  label: string;
  n?: number;
}
export type PhoneSegLook = 'seg' | 'pill' | 'sort' | 'chips';

@Component({
  selector: 'div[mjPhoneSeg]',
  styleUrl: './phone-seg.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', '[class]': "'mj-pseg ' + look()", '[attr.aria-label]': 'label()' },
  template: `@for (i of items(); track i.v) {<button type="button" class="mj-pseg-b" [class.on]="i.v === value()" [attr.aria-pressed]="i.v === value()" (click)="valueChange.emit(i.v)">{{ i.label }}@if (i.n !== undefined) {<span class="mj-pseg-n">{{ num(i.n) }}</span>}</button>}`,
})
export class PhoneSegComponent {
  readonly label = input.required<string>();
  readonly items = input.required<readonly PhoneSegItem[]>();
  readonly value = input.required<string>();
  readonly look = input<PhoneSegLook>('seg');
  readonly valueChange = output<string>();
  protected readonly num = digits;
}
