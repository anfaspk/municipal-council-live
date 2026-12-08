import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, hourStr, pct, pctSign } from '../../domain/format';
import { VtHourCol, VtHourMode, VtRange } from '../../domain/voters/voters-view';
import { vc } from './voters-strings';
import { countAxis, spanOf, VcSeries } from './voters.model';

@Component({
  selector: 'div[vcHours]',
  host: { class: 'vc-hrs-b' },
  template: `@let c = chart();
    <div class="vc-plot" dir="ltr">
      @for (t of c.ticks; track $index) {
        <span class="vc-yl" [style.--y]="t.f">{{ t.text }}</span>
      }
      <div
        class="vc-pbox"
        tabindex="0"
        role="img"
        [attr.aria-label]="aria()"
        [class.drag]="drag() !== null"
        [class.hov]="hov() !== null"
        (pointerdown)="down($event)"
        (pointermove)="move($event)"
        (pointerup)="up($event)"
        (pointerleave)="hov.set(null)"
        (pointercancel)="drag.set(null)"
        (keydown)="key($event)"
      >
        @for (t of c.ticks; track $index) {
          <i class="vc-gl" [style.--y]="t.f"></i>
        }
        @if (shown(); as r) {
          <div class="vc-brush" [style.--a]="r.a" [style.--w]="r.w" aria-hidden="true">
            <i class="vc-handle s"></i><i class="vc-handle e"></i>
          </div>
        }
        <div class="vc-cols">
          @for (col of c.cols; track col.h; let ci = $index) {
            <div class="vc-hc" [class.off]="out(col.h)" [class.on]="hov() === ci" [class.h8]="col.h === 8" [attr.data-fig]="'vc.h.' + col.h">
              <div class="vc-stack" [style.--k]="col.k" [style.--i]="ci">
                @for (p of col.parts; track p.id) {
                  <i
                    class="vc-part"
                    [class.dim]="lit() !== null && lit() !== p.id"
                    [attr.data-t]="p.pick ? p.id : null"
                    [style.--c]="p.color"
                    [style.--n]="p.n"
                  ></i>
                }
              </div>
              <span class="vc-xl">{{ col.label }}</span>
            </div>
          }
        </div>
        @if (tip(); as tp) {
          <div class="vc-htip" [class.before]="tp.before" [style.--a]="tp.a" aria-hidden="true">
            <b>{{ tp.title }}</b>
            @for (r of tp.rows; track $index) {
              <span [style.--c]="r.color" [class.dim]="r.dim"><i></i>{{ r.label }}<em>{{ r.text }}</em></span>
            }
            <span class="sum">{{ tp.sumLabel }}<em>{{ tp.sum }}</em></span>
          </div>
        }
      </div>
    </div>
    <p class="mj-sr" aria-live="polite">{{ said() }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcHoursComponent {
  readonly cols = input.required<readonly VtHourCol[]>();
  readonly series = input.required<readonly VcSeries[]>();
  readonly mode = input<VtHourMode>('each');
  readonly aria = input('');
  readonly lit = input<number | null>(null);
  readonly range = input<VtRange | null>(null);
  readonly pick = output<number>();
  readonly rangeChange = output<VtRange | null>();

  protected readonly drag = signal<{ start: number; r: VtRange; moved: boolean } | null>(null);
  protected readonly hov = signal<number | null>(null);

  protected readonly chart = computed(() => {
    const cols = this.cols(),
      series = this.series(),
      mix = this.mode() === 'mix',
      { top, ticks } = mix
        ? { top: 1, ticks: [0, 0.25, 0.5, 0.75, 1] }
        : countAxis(Math.max(0, ...cols.map((c) => c.sum)));
    return {
      ticks: ticks.map((n) => ({
        f: n / top,
        text: mix ? fmt(n * 100) + pctSign() : fmt(n),
      })),
      cols: cols.map((c) => ({
        h: c.h,
        k: mix ? (c.sum ? 1 : 0) : c.sum / top,
        label: hourStr(c.h),
        parts: series.map((s, j) => ({
          id: s.id,
          pick: s.type,
          color: s.color,
          n: c.parts[j] ?? 0,
        })),
      })),
    };
  });
  protected readonly shown = computed(() => {
    const r = this.drag()?.r ?? this.range(),
      hs = this.cols().map((c) => c.h);
    if (!r || !hs.length) return null;
    const a = hs.indexOf(r.from),
      b = hs.indexOf(r.to);
    return a < 0 || b < 0 ? null : { a: a / hs.length, w: (b - a + 1) / hs.length };
  });
  protected readonly tip = computed(() => {
    const i = this.hov(),
      cols = this.cols(),
      c = i === null || this.drag() ? undefined : cols[i];
    if (!c || i === null) return null;
    const mix = this.mode() === 'mix',
      lit = this.lit(),
      before = (i + 0.5) / cols.length > 0.6;
    return {
      before,
      a: before ? i / cols.length : (i + 1) / cols.length,
      title: vc('vcHourAt', { h: hourStr(c.h) }),
      rows: this.series()
        .map((s, j) => ({
          color: s.color,
          label: s.label,
          dim: lit !== null && lit !== s.id,
          text: mix ? pct((c.parts[j] ?? 0) * 100) : fmt(c.parts[j] ?? 0),
        }))
        .reverse(),
      sumLabel: vc(this.mode() === 'cum' ? 'vcColSoFar' : 'vcColVotes'),
      sum: fmt(c.sum),
    };
  });
  protected readonly said = computed(() => {
    const r = this.range();
    if (!r) return '';
    const sum = this.cols()
      .filter((c) => c.h >= r.from && c.h <= r.to)
      .reduce((a, c) => a + c.sum, 0);
    return vc('vcFromTo', { a: hourStr(r.from), b: hourStr(r.to + 1) }) + ': ' + fmt(sum);
  });

  protected out(h: number): boolean {
    const r = this.drag()?.r ?? this.range();
    return !!r && (h < r.from || h > r.to);
  }

  private indexAt(e: PointerEvent): number | null {
    const box = (e.currentTarget as HTMLElement).querySelector('.vc-cols'),
      n = this.cols().length;
    if (!box || !n) return null;
    const r = box.getBoundingClientRect();
    if (!r.width) return null;
    return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)));
  }
  private hourAt(e: PointerEvent): number | null {
    const i = this.indexAt(e);
    return i === null ? null : this.cols()[i]!.h;
  }
  protected down(e: PointerEvent): void {
    if (e.button !== 0) return;
    const h = this.hourAt(e);
    if (h === null) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.drag.set({ start: h, r: { from: h, to: h }, moved: false });
  }
  protected move(e: PointerEvent): void {
    const d = this.drag();
    if (!d) {
      if (e.pointerType === 'mouse') this.hov.set(this.indexAt(e));
      return;
    }
    const h = this.hourAt(e);
    if (h === null || (h === d.start && !d.moved)) return;
    this.drag.set({ start: d.start, r: spanOf(d.start, h), moved: true });
  }
  protected up(e: PointerEvent): void {
    const d = this.drag();
    this.drag.set(null);
    if (!d) return;
    if (d.moved) return this.rangeChange.emit(d.r);
    if (e.pointerType !== 'mouse') this.hov.set(this.indexAt(e));
    const t = (e.target as Element | null)?.closest('[data-t]')?.getAttribute('data-t');
    if (t !== null && t !== undefined) this.pick.emit(+t);
  }
  protected key(e: KeyboardEvent): void {
    const hs = this.cols().map((c) => c.h);
    if (!hs.length) return;
    const r = this.range(),
      step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    let next: VtRange | null = null;
    if (e.key === 'Home') next = { from: hs[0]!, to: hs[0]! };
    else if (e.key === 'End') next = { from: hs.at(-1)!, to: hs.at(-1)! };
    else if (step) {
      const clamp = (h: number) => Math.max(hs[0]!, Math.min(hs.at(-1)!, h));
      if (!r) next = step > 0 ? { from: hs[0]!, to: hs[0]! } : { from: hs.at(-1)!, to: hs.at(-1)! };
      else if (e.shiftKey) next = spanOf(r.from, clamp(r.to + step));
      else {
        const h = clamp(r.from + step);
        next = { from: h, to: h };
      }
    }
    if (!next) return;
    e.preventDefault();
    this.rangeChange.emit(next);
  }
}
