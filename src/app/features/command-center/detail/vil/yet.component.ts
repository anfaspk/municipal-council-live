import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../../domain/format';
import { Age } from '../../../../domain/stats/age';
import { orDash } from '../charts/chart';
import { dt } from '../detail-strings';
import { AgeBarRow, ageBarsModel } from '../parts/age.model';

@Component({
  selector: 'ol.dt-yet',
  template: `@for (r of model().rows; track r.band) {
  <li class="dt-yet-col" [class.top]="r.top" [style.--j]="$index" [attr.aria-label]="say(r)">
    <b class="mj-num" aria-hidden="true">{{ n(r.v) }}</b>
    <span class="dt-yet-bars" aria-hidden="true"><i class="m" [style.--k]="r.km"></i><i class="f" [style.--k]="r.kf"></i></span>
    <span class="dt-yet-b mj-num" aria-hidden="true">{{ r.label }}</span>
  </li>
}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class YetComponent {
  readonly ages = input.required<Age | null>();
  protected readonly model = computed(() => ageBarsModel(this.ages()));
  protected readonly n = (x: number | null) => orDash(x, fmt);
  protected say(r: AgeBarRow): string {
    return dt('dtYetRow', { b: r.label, n: this.n(r.v), m: this.n(r.m), f: this.n(r.f) });
  }
}
