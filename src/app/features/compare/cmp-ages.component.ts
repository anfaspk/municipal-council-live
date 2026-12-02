import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { digits, pct } from '../../domain/format';
import { listSep } from '../../domain/locale';
import { DigitsPipe } from '../../shared/ui/format.pipes';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { ageGroups } from './compare.model';

@Component({
  selector: 'section[cmpAges]',
  imports: [CmpTPipe, DigitsPipe],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpAgesT' | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpAgesS' | cmpT }}</p>
      </div>
    </header>
    <div class="cmp-ages" role="list">
      @for (g of a().groups; track g.band; let gi = $index) {
        <div class="cmp-ag" role="listitem" [attr.aria-label]="label(g)">
          <div class="cmp-acols">
            @for (b of g.bars; track b.code) {
              <span class="cmp-acol" [style.--c]="b.color" [style.--k]="b.k" [style.--i]="gi" [title]="(b.year | digits) + ': ' + show(b.v)">
                <i></i>
              </span>
            }
          </div>
          <span class="cmp-al">{{ g.over ? ('cmpAgeOver' | cmpT: { n: g.label }) : g.label }}</span>
        </div>
      }
    </div>
    <p class="cmp-note">{{ 'cmpAgeNote' | cmpT }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpAgesComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly a = computed(() => ageGroups(this.els()));
  protected show(v: number | null): string {
    return v === null ? cmp('cmpNoData') : pct(v);
  }
  protected label(g: ReturnType<typeof ageGroups>['groups'][number]): string {
    const name = g.over ? cmp('cmpAgeOver', { n: g.label }) : g.label;
    return name + ': ' + g.bars.map((b) => digits(b.year) + ' ' + this.show(b.v)).join(listSep());
  }
}
