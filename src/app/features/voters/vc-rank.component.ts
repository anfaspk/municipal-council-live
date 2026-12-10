import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { digits, name } from '../../domain/format';
import { VtList } from '../../domain/voters/voters';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { VcTPipe } from './vc-t.pipe';
import { colorOf, shareOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcRank]',
  imports: [VcTPipe, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-card vc-rank' },
  template: `<header class="vc-ch">
      <span class="vc-kick">{{ 'vcRankK' | vcT }}</span>
      <h3 class="vc-h">{{ 'vcRankT' | vcT: { c: (list() === 'work' ? 'vcWork' : 'vcEdu') | vcT } }}</h3>
      <p class="vc-s">{{ 'vcRankS' | vcT }}</p>
    </header>
    <ol class="vc-rk-l">
      @for (r of rows(); track r.id) {
        <li>
          <button type="button" class="vc-rk" [class.on]="r.id === lit()" [attr.aria-pressed]="r.id === lit()" [style.--c]="r.color"
            [style.--k]="r.k" [style.--i]="$index" (click)="pick.emit(r.id)">
            <span class="vc-rk-n" aria-hidden="true">{{ r.rank }}</span>
            <span class="vc-rk-name">{{ r.name }}</span>
            <span class="vc-rk-v">
              @if (r.x !== null) {
                <b [attr.data-fig]="'vc.' + list() + '.' + r.id" [mjCountUp]="r.x" [countDuration]="800"></b>
              } @else {
                <b [attr.data-fig]="'vc.' + list() + '.' + r.id">—</b>
              }
              <small>{{ r.share }}</small>
            </span>
            <span class="vc-rk-bar" aria-hidden="true"><i></i></span>
          </button>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcRankComponent {
  readonly cat = input.required<VcCategory>();
  readonly list = input.required<VtList>();
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected readonly rows = computed(() => {
    const c = this.cat();
    return c.groups.map((g) => ({
      id: g.type.id,
      rank: digits(g.rank),
      name: name(g.type),
      x: g.x,
      k: g.k,
      share: shareOf(g.x, c.total),
      color: colorOf(g.type.id),
    }));
  });
}
