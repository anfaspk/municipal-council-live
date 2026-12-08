import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { backArrow, forwardArrow } from '../../domain/locale';
import { VcColChart } from './voters-tables';

@Component({
  selector: 'div[vcCols]',
  host: { class: 'vc-cplot', '[style.--n]': 'chart().groups.length' },
  template: `@let c = chart();
    @let i = at();
    @for (t of c.ticks; track $index) {
      <span class="vc-cyl" [style.--y]="t.f">{{ t.text }}</span>
    }
    <div
      class="vc-cbox"
      tabindex="0"
      role="img"
      [class.hov]="i !== null"
      [attr.aria-label]="aria()"
      (pointerleave)="leave($event)"
      (blur)="at.set(null)"
      (keydown)="key($event)"
    >
      @for (t of c.ticks; track $index) {
        <i class="vc-cgl" [style.--y]="t.f"></i>
      }
      @for (g of c.groups; track g.key; let gi = $index) {
        <div
          class="vc-cg"
          [class.on]="i === gi"
          [class.dim]="lit() !== null && lit() !== g.id"
          (pointerenter)="at.set(gi)"
          (pointerdown)="at.set(gi)"
        >
          @for (b of g.bars; track b.key) {
            <span class="vc-cb" [style.--c]="b.color">
              @if (b.k !== null) {
                <i class="vc-3d" [style.--k]="b.k" [style.--i]="gi"></i>
              }
            </span>
          }
        </div>
      }
      @if (tip(); as tp) {
        <div class="vc-ctip" [class.before]="!tp.after" [style.--a]="tp.a" aria-hidden="true">
          <b>{{ tp.g.title }}</b>
          @for (r of tp.g.rows; track $index) {
            <span [style.--c]="r.color"><i></i>{{ r.label }}<em>{{ r.text }}</em></span>
          }
        </div>
      }
    </div>
    <div class="vc-cxls">
      @for (g of c.groups; track g.key; let gi = $index) {
        <button
          type="button"
          class="vc-cxl"
          [class.on]="i === gi"
          [attr.aria-pressed]="lit() === g.id"
          [style.--c]="g.dot"
          (click)="pick.emit(g.id)"
        >
          <i></i><span>{{ g.label }}</span>
        </button>
      }
    </div>
    <p class="mj-sr" aria-live="polite">{{ said() }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcColsComponent {
  readonly chart = input.required<VcColChart>();
  readonly aria = input.required<string>();
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly at = signal<number | null>(null);
  protected readonly tip = computed(() => {
    const groups = this.chart().groups,
      i = this.at(),
      g = i === null ? undefined : groups[i];
    if (!g || i === null) return null;
    const after = (i + 0.5) / groups.length <= 0.6;
    return { g, after, a: after ? (i + 1) / groups.length : i / groups.length };
  });
  protected readonly said = computed(() => {
    const t = this.tip();
    return t ? [t.g.title, ...t.g.rows.map((r) => r.label + ' ' + r.text)].join(' · ') : '';
  });

  protected leave(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.at.set(null);
  }
  protected key(e: KeyboardEvent): void {
    const n = this.chart().groups.length,
      i = this.at();
    const to =
      e.key === forwardArrow()
        ? Math.min(n - 1, (i ?? -1) + 1)
        : e.key === backArrow()
          ? Math.max(0, (i ?? n) - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : undefined;
    if (to === undefined || !n) return;
    e.preventDefault();
    this.at.set(to);
  }
}
