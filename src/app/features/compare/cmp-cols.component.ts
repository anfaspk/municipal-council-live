import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { ColumnHover, tipSide } from './cmp-column-hover';
import { ColChart } from './compare-panels.model';

@Component({
  selector: 'div[cmpCols]',
  host: {
    class: 'cmp-plot cmp-cplot',
    '[attr.dir]': "ltr() ? 'ltr' : null",
    '[style.--n]': 'chart().groups.length',
  },
  template: `@let c = chart();
    @let i = hover.at();
    @for (t of c.ticks; track $index) {
      <span class="cmp-yl" [style.--y]="t.f">{{ t.text }}</span>
    }
    <div
      class="cmp-pbox cmp-cbox"
      tabindex="0"
      role="img"
      [class.hov]="i !== null"
      [class.dense]="dense()"
      [attr.aria-label]="aria()"
      (pointerleave)="hover.leave($event)"
      (blur)="hover.at.set(null)"
      (keydown)="hover.key($event, c.groups.length, ltr() ? 'ltr' : 'x')"
    >
      @for (t of c.ticks; track $index) {
        <i class="cmp-cgl" [style.--y]="t.f"></i>
      }
      @for (g of c.groups; track g.key; let gi = $index) {
        <div class="cmp-cg" [class.on]="i === gi" [class.mark]="g.mark" (pointerenter)="hover.enter(gi)" (pointerdown)="hover.enter(gi)">
          @for (b of g.bars; track b.key) {
            <span class="cmp-cb" [class.run]="b.run" [style.--c]="b.color">
              @if (b.k !== null) {
                <i class="cmp-3d" [style.--k]="b.k" [style.--i]="gi"></i>
              }
            </span>
          }
        </div>
      }
      @if (tip(); as tp) {
        <div class="cmp-tip cmp-ctip" [class.before]="!tp.after" [style.--a]="tp.a" aria-hidden="true">
          <b>{{ tp.g.title }}</b>
          @for (r of tp.g.rows; track $index) {
            <span [style.--c]="r.color"><i></i>{{ r.label }}<em>{{ r.text }}</em></span>
          }
          @for (n of tp.g.notes; track $index) {
            <small>{{ n }}</small>
          }
        </div>
      }
    </div>
    <div class="cmp-cxls" aria-hidden="true">
      @for (g of c.groups; track g.key; let gi = $index) {
        <span class="cmp-cxl" [class.on]="i === gi" [class.mark]="g.mark" [style.--c]="g.dot">
          @if (g.dot) {
            <i></i>
          }
          {{ g.label }}
        </span>
      }
    </div>
    <p class="mj-sr" aria-live="polite">{{ said() }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpColsComponent {
  readonly chart = input.required<ColChart>();
  readonly aria = input.required<string>();
  readonly ltr = input(false);
  protected readonly hover = new ColumnHover();
  protected readonly dense = computed(() => this.chart().groups.length > 8);
  protected readonly tip = computed(() => {
    const groups = this.chart().groups,
      i = this.hover.at();
    const g = i === null ? undefined : groups[i];
    return g && i !== null ? { ...tipSide(i, groups.length), g } : null;
  });
  protected readonly said = computed(() => {
    const t = this.tip();
    if (!t) return '';
    return [t.g.title, ...t.g.rows.map((r) => r.label + ' ' + r.text), ...t.g.notes].join(' · ');
  });
}
