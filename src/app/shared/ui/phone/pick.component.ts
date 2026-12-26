import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { PhIconComponent, type PhIconName } from './ph-icon.component';

export interface PickOption {
  v: string;
  label: string;
}

@Component({
  selector: 'div[mjPick]',
  imports: [PhIconComponent],
  styleUrl: './pick.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-pick' },
  template: `<span class="mj-pick-ic"><svg [mjPhIcon]="icon()"></svg></span><span class="mj-pick-t" aria-hidden="true"><small>{{ label() }}</small><b>{{ shown() }}</b></span><svg class="mj-pick-v" mjPhIcon="down"></svg><select [attr.aria-label]="label()" [value]="value()" (change)="chosen($event)">@for (o of options(); track o.v) {<option [value]="o.v" [selected]="o.v === value()">{{ o.label }}</option>}</select>`,
})
export class PickComponent {
  readonly icon = input.required<PhIconName>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly PickOption[]>();
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
  protected readonly shown = computed(
    () => this.options().find((o) => o.v === this.value())?.label ?? '—',
  );
  protected chosen(e: Event): void {
    this.valueChange.emit((e.target as HTMLSelectElement).value);
  }
}
