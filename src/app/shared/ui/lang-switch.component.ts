import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../core/i18n/i18n';
import { switchLang } from '../../core/i18n/switch';
import { lang, type Lang } from '../../domain/locale';

@Component({
  selector: 'button[mjLang]',
  host: {
    type: 'button',
    '[attr.title]': 'hint',
    '(click)': 'go()',
  },
  template: `<ng-content /><span [class]="labelClass()" [attr.lang]="other">{{ label }}</span>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LangSwitchComponent {
  readonly labelClass = input('', { alias: 'mjLang' });
  protected readonly other: Lang = lang() === 'ar' ? 'en' : 'ar';
  protected readonly label = t('langName');
  protected readonly hint = t('langSwitchL');
  private readonly injector = inject(Injector);
  protected go(): void {
    switchLang(this.injector, this.other);
  }
}
