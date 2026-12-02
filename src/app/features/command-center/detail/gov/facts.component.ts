import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { pct } from '../../../../domain/format';
import { band } from '../../../../domain/stats/turnout';
import { IconComponent } from '../../../../shared/ui/icon.component';
import { DASH } from '../charts/chart';
import { DtTPipe } from '../dt-t.pipe';
import { Facts } from './gov.model';

@Component({
  selector: 'div.dt-facts',
  imports: [DtTPipe, IconComponent],
  template: `@let m = model();
@if (m.top; as x) {
  <button type="button" class="dt-fact top" [class]="bandOf(x.t)" (click)="pick.emit(x.id)"><i class="dt-fact-ic"><svg [mjIcon]="'trend'"></svg></i><span class="dt-fact-k">{{ 'dtBest' | dtT }}</span><b class="dt-fact-n">{{ x.name }}</b><span class="dt-fact-v mj-num">{{ pct(x.t) }}</span></button>
} @else {
  <div class="dt-fact top"><i class="dt-fact-ic"><svg [mjIcon]="'trend'"></svg></i><span class="dt-fact-k">{{ 'dtBest' | dtT }}</span><b class="dt-fact-n">{{ dash }}</b></div>
}
@if (m.low; as x) {
  <button type="button" class="dt-fact low-t" [class]="bandOf(x.t)" (click)="pick.emit(x.id)"><i class="dt-fact-ic"><svg [mjIcon]="'trend'"></svg></i><span class="dt-fact-k">{{ 'dtLeast' | dtT }}</span><b class="dt-fact-n">{{ x.name }}</b><span class="dt-fact-v mj-num">{{ pct(x.t) }}</span></button>
} @else {
  <div class="dt-fact low-t"><i class="dt-fact-ic"><svg [mjIcon]="'trend'"></svg></i><span class="dt-fact-k">{{ 'dtLeast' | dtT }}</span><b class="dt-fact-n">{{ dash }}</b></div>
}
<div class="dt-fact age"><i class="dt-fact-ic"><svg [mjIcon]="'layers'"></svg></i><span class="dt-fact-k">{{ 'dtTopAge' | dtT }}</span><b class="dt-fact-n mj-num">{{ m.age?.label ?? dash }}</b>@if (m.age; as a) {<span class="dt-fact-v mj-num">{{ a.share }} <small>{{ 'dtShareL' | dtT }}</small></span>}</div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FactsComponent {
  readonly model = input.required<Facts>();
  readonly pick = output<number>();
  protected readonly pct = pct;
  protected readonly dash = DASH;
  protected readonly bandOf = band;
}
