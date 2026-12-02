import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { ct } from '../../../core/i18n/count-strings';
import { CGov, CWil, countRace } from '../../../domain/count/count';
import { STATUS_LABEL } from '../stage/stage-markup';
import { CountStats } from './panel-parts';
import { pctSign, pctWhole } from '../../../domain/format';

@Component({
  selector: 'div.cx-whw',
  templateUrl: './wilayat-head.component.html',
  imports: [CountStats],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WilayatHead {
  protected readonly pctSign = pctSign();
  readonly revision = input(0);
  readonly governorate = input.required<CGov>();
  readonly wilayat = input.required<CWil>();
  protected readonly text = ct;
  protected readonly race = computed(() => countRace(this.wilayat()));
  protected readonly status = computed(() => STATUS_LABEL[this.wilayat().st]);
  protected readonly ring = computed(() => {
    const p = Math.min(100, this.race().p),
      circumference = 2 * Math.PI * 34;
    return {
      text: this.wilayat().unread ? '—' : pctWhole(this.race().p),
      dash: ((circumference * p) / 100).toFixed(2) + ' ' + circumference.toFixed(2),
    };
  });
}
