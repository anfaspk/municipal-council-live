import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { PhoneTableComponent } from '../../../shared/ui/phone/phone-table.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { pd } from './phone-dash-strings';
import { PdTPipe } from './pd-t.pipe';
import { PhoneDashView } from './phone-dash.view';

@Component({
  selector: 'section[phGovs]',
  imports: [PdTPipe, PhoneTableComponent, SectionHeadComponent],
  host: { class: 'ph-card ph-govs' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div mjSecHead icon="bars" [heading]="'pdGovs' | pdT" [line]="'pdGovsD' | pdT"></div>
    <div mjTable [caption]="'pdGovs' | pdT" [heads]="heads" [rows]="view.rows()" [canPick]="true" (pick)="pick.emit($event)"></div>`,
})
export class PhGovsComponent {
  readonly pick = output<string>();
  protected readonly view = inject(PhoneDashView);
  protected readonly heads = ['pdHGov', 'pdHPct', 'pdHVoted', 'pdHReg'].map((k) => pd(k));
}
