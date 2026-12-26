import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { LOGO, logoFor, MOI_LOGO } from '../brand';
import { keepEdge } from './edge-pad';
import { PhIconComponent } from './ph-icon.component';
import { PhTPipe } from './ph-t.pipe';
import { SkinComponent } from './skin.component';

@Component({
  selector: 'header[mjPhoneHead]',
  imports: [PhIconComponent, PhTPipe, SkinComponent],
  styleUrl: './phone-head.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-phead' },
  template: `<i mjSkin hidden></i>
    @if (canBack()) {<button type="button" class="mj-phead-b" [attr.aria-label]="'phBack' | phT" (click)="back.emit()"><svg mjPhIcon="back"></svg></button>}
    <img class="mj-phead-logo" [attr.src]="logos.moi.src" [attr.srcset]="logos.moi.srcset" width="790" height="875" decoding="async" [alt]="moiAlt">
    <span class="mj-phead-t"><h1 class="mj-phead-h">{{ heading() }}</h1>@if (sub()) {<span class="mj-phead-s">{{ sub() }}</span>}</span>
    <img class="mj-phead-logo" [attr.src]="logos.el.src" [attr.srcset]="logos.el.srcset" width="1000" height="1082" decoding="async" [alt]="elAlt">
    @if (canRefresh()) {<button type="button" class="mj-phead-b" [class.busy]="busy()" [attr.aria-label]="(busy() ? 'phRefreshing' : 'phRefresh') | phT" [attr.aria-disabled]="busy() || null" (click)="refresh.emit()"><svg mjPhIcon="refresh"></svg></button>}
    <button type="button" class="mj-phead-b" [attr.aria-label]="'appbarMenu' | phT" (click)="menu.emit()"><svg mjPhIcon="menu"></svg></button>
    <svg class="mj-phead-wave" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true"><path class="g" d="M0 7C60 1 120 4 190 8S330 12 400 5V11H0Z"/><path class="m" d="M0 9C80 13 150 6 220 7S340 4 400 9V12H0Z"/><path class="d" d="M0 11C90 9 160 12 240 11S350 9 400 11V13H0Z"/></svg>`,
})
export class PhoneHeadComponent {
  readonly heading = input.required<string>();
  readonly sub = input('');
  readonly canBack = input(false);
  readonly canRefresh = input(true);
  readonly busy = input(false);
  readonly back = output<void>();
  readonly refresh = output<void>();
  readonly menu = output<void>();
  protected readonly moiAlt = t('moiLogoAlt');
  protected readonly elAlt = t('elecLogoAlt');
  protected readonly logos = { moi: logoFor(MOI_LOGO, true), el: logoFor(LOGO, true) };

  constructor() {
    keepEdge('start');
  }
}
