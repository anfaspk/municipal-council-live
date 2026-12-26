import { ChangeDetectionStrategy, Component, input, model, ViewEncapsulation } from '@angular/core';
import { PhIconComponent, type PhIconName } from './ph-icon.component';
import { PhTPipe } from './ph-t.pipe';

@Component({
  selector: 'div[mjSecHead]',
  imports: [PhIconComponent, PhTPipe],
  styleUrl: './section-head.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-shead' },
  template: `@if (icon(); as ic) {<span class="mj-shead-ic"><svg [mjPhIcon]="ic"></svg></span>}<ng-content select="[ic]" /><span class="mj-shead-t"><h2>{{ heading() }}</h2>@if (line()) {<p>{{ line() }}</p>}</span><ng-content />@if (table() !== null) {<button type="button" class="mj-shead-b" [class.on]="table()" [attr.aria-pressed]="table()" (click)="table.set(!table())"><svg mjPhIcon="rows"></svg>{{ 'phTable' | phT }}</button>}`,
})
export class SectionHeadComponent {
  readonly icon = input<PhIconName | null>(null);
  readonly heading = input.required<string>();
  readonly line = input('');
  readonly table = model<boolean | null>(null);
}
