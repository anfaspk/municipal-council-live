import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { keepEdge } from './edge-pad';
import { PhIconComponent } from './ph-icon.component';
import { ph } from './ph-strings';
import type { PhoneBarItem, PhoneTab } from './phone-tabs';

@Component({
  selector: 'nav[mjPhoneBar]',
  imports: [PhIconComponent],
  styleUrl: './phone-bar.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-pbar', '[attr.aria-label]': 'name' },
  template: `@for (b of items(); track b.id) {<button type="button" class="mj-pbar-b" [class.on]="b.id === on()" [attr.aria-label]="b.id === on() ? null : b.label" [attr.aria-current]="b.id === on() ? 'page' : null" (click)="go.emit(b.id)"><svg [mjPhIcon]="b.icon"></svg>@if (b.id === on()) {<span>{{ b.label }}</span>}</button>}`,
})
export class PhoneBarComponent {
  readonly items = input.required<readonly PhoneBarItem[]>();
  readonly on = input.required<PhoneTab>();
  readonly go = output<PhoneTab>();
  protected readonly name = ph('phTabs');

  constructor() {
    keepEdge('end');
  }
}
