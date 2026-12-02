import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { pct } from '../../domain/format';
import { ColumnHover, tipSide } from './cmp-column-hover';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { ageGroups } from './compare.model';

/* Voters by age: per age band a column for each election on one share axis, youngest at the
   start; the band under the pointer, a tap or the arrow keys is lit and its shares shown in a tip. */
@Component({
  selector: 'section[cmpAges]',
  imports: [CmpTPipe],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpAgesT' | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpAgesS' | cmpT }}</p>
      </div>
    </header>
    @let a = view();
    @let i = hover.at();
    <div class="cmp-plot cmp-cplot" [style.--n]="a.groups.length">
      @for (t of a.ticks; track $index) {
        <span class="cmp-yl" [style.--y]="t.f">{{ t.text }}</span>
      }
      <div
        class="cmp-pbox cmp-cbox"
        tabindex="0"
        role="img"
        [class.hov]="i !== null"
        [attr.aria-label]="'cmpAgesAria' | cmpT"
        (pointerleave)="hover.leave($event)"
        (blur)="hover.at.set(null)"
        (keydown)="hover.key($event, a.groups.length)"
      >
        @for (t of a.ticks; track $index) {
          <i class="cmp-cgl" [style.--y]="t.f"></i>
        }
        @for (g of a.groups; track g.band; let gi = $index) {
          <div class="cmp-cg" [class.on]="i === gi" (pointerenter)="hover.enter(gi)" (pointerdown)="hover.enter(gi)">
            @for (b of g.bars; track b.code) {
              <span class="cmp-cb" [style.--c]="b.color" [style.--k]="b.k" [style.--i]="gi"><i></i></span>
            }
          </div>
        }
        @if (tip(); as tp) {
          <div class="cmp-tip cmp-ctip" [class.before]="!tp.after" [style.--a]="tp.a" aria-hidden="true">
            <b>{{ tp.title }}</b>
            @for (r of tp.rows; track r.code) {
              <span [style.--c]="r.color"><i></i>{{ r.label }}<em>{{ r.text }}</em></span>
            }
          </div>
        }
      </div>
      <div class="cmp-cxls" aria-hidden="true">
        @for (g of a.groups; track g.band; let gi = $index) {
          <span class="cmp-cxl" [class.on]="i === gi">{{ name(g) }}</span>
        }
      </div>
    </div>
    <footer class="cmp-legend">
      @for (b of a.groups[0]?.bars ?? []; track b.code) {
        <span [style.--c]="b.color"><i></i>{{ b.label }}</span>
      }
    </footer>
    <p class="cmp-note">{{ 'cmpAgeNote' | cmpT }}</p>
    <p class="mj-sr" aria-live="polite">{{ said() }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpAgesComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly hover = new ColumnHover();
  protected readonly view = computed(() => ageGroups(this.els()));

  protected readonly tip = computed(() => {
    const groups = this.view().groups,
      i = this.hover.at();
    const g = i === null ? undefined : groups[i];
    if (!g || i === null) return null;
    return {
      ...tipSide(i, groups.length),
      title: cmp('cmpAgeBand', { n: this.name(g) }),
      rows: g.bars.map((b) => ({
        code: b.code,
        color: b.color,
        label: b.label,
        text: b.v === null ? '—' : pct(b.v),
      })),
    };
  });
  protected readonly said = computed(() => {
    const t = this.tip();
    return t ? t.title + ': ' + t.rows.map((r) => r.label + ' ' + r.text).join(' · ') : '';
  });

  protected name(g: Group): string {
    return g.over ? cmp('cmpAgeOver', { n: g.label }) : g.label;
  }
}

type Group = ReturnType<typeof ageGroups>['groups'][number];
