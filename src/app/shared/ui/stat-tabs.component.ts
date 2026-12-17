import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../core/i18n/i18n';
import { TPipe } from './t.pipe';

export type StatTab = 'compare' | 'voters';

@Component({
  selector: 'div.mj-stabs',
  imports: [TPipe],
  host: { role: 'tablist', '[attr.aria-label]': 'label' },
  template: `@for (k of tabs; track k) {<button type="button" role="tab" class="mj-stab" [attr.data-tab]="k" [attr.aria-selected]="k === on()" (click)="go(k)">{{ k | t }}</button>}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatTabsComponent {
  readonly on = input.required<StatTab>();
  readonly pick = output<StatTab>();
  protected readonly tabs: readonly StatTab[] = ['compare', 'voters'];
  protected readonly label = t('goStats');

  protected go(k: StatTab): void {
    if (k !== this.on()) this.pick.emit(k);
  }
}
