import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection, turnoutOf } from '../../domain/compare/compare';
import { fmt, pct } from '../../domain/format';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpColsComponent } from './cmp-cols.component';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { volumeColumns } from './compare-panels.model';
import { colorOf, labelOf } from './compare.model';

@Component({
  selector: 'section[cmpVolume]',
  imports: [CmpTPipe, IconComponent, CmpColsComponent],
  template: `<header class="cmp-ch">
      <div class="cmp-cht">
        <span class="cmp-ic" aria-hidden="true"><svg [mjIcon]="'people'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'cmpVolT' | cmpT }}</h3>
          <p class="mj-panel-title">{{ 'cmpVolS' | cmpT }}</p>
        </div>
      </div>
    </header>
    <div class="cmp-legend cmp-legend-sq">
      <span class="reg"><i></i>{{ 'cmpRegistered' | cmpT }}</span>
      <span class="vot"><i></i>{{ 'cmpVotesCast' | cmpT }}</span>
    </div>
    <div cmpCols [chart]="chart()" [aria]="aria"></div>
    <div class="cmp-tscroll cmp-mini" tabindex="0" role="region" [attr.aria-label]="'cmpVolT' | cmpT">
      <table class="cmp-table">
        <caption class="mj-sr">{{ 'cmpVolT' | cmpT }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ 'cmpTermCol' | cmpT }}</th>
            <th scope="col" class="num">{{ 'cmpRegistered' | cmpT }}</th>
            <th scope="col" class="num">{{ 'cmpVoted' | cmpT }}</th>
            <th scope="col" class="num">{{ 'cmpTurnout' | cmpT }}</th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.code; let i = $index) {
            <tr [style.--i]="i" [style.--c]="r.color">
              <th scope="row" class="cmp-dth"><i class="cmp-dot-s"></i>{{ r.label }}</th>
              <td class="num">{{ r.reg }}</td>
              <td class="num">{{ r.votes }}</td>
              <td class="num strong">{{ r.turnout }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpVolumeComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly aria = cmp('cmpVolAria');
  protected readonly chart = computed(() => volumeColumns(this.els()));
  protected readonly rows = computed(() =>
    this.els().map((e) => {
      const t = turnoutOf(e);
      return {
        code: e.code,
        color: colorOf(e.code),
        label: labelOf(e),
        reg: fmt(e.reg.t),
        votes: e.has ? fmt(e.v.t) : '—',
        turnout: t === null ? '—' : pct(t),
      };
    }),
  );
}
