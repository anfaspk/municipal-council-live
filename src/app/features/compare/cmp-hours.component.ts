import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { hourStr, pct } from '../../domain/format';
import { DigitsPipe } from '../../shared/ui/format.pipes';
import { uid } from '../../shared/ui/uid';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { HOURS_BOX, hoursChart, HoursMode, nearestHour } from './compare.model';

@Component({
  selector: 'section[cmpHours]',
  imports: [CmpTPipe, DigitsPipe],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpHoursT' | cmpT }}</h3>
        <p class="mj-panel-title">{{ (mode() === 'cum' ? 'cmpHoursCum' : 'cmpHoursPer') | cmpT }}</p>
      </div>
      <div class="cmp-tabs" role="group" [attr.aria-label]="'cmpMode' | cmpT">
        <button type="button" [attr.aria-pressed]="mode() === 'cum'" (click)="modeChange.emit('cum')">{{ 'cmpHoursCum' | cmpT }}</button>
        <button type="button" [attr.aria-pressed]="mode() === 'hour'" (click)="modeChange.emit('hour')">{{ 'cmpHoursPer' | cmpT }}</button>
      </div>
    </header>
    @if (chart(); as c) {
      @let i = at();
      <div class="cmp-plot" dir="ltr">
        @for (t of c.ticks; track $index) {
          <span class="cmp-yl" [style.--y]="t.f">{{ t.text }}</span>
        }
        <div
          class="cmp-pbox"
          tabindex="0"
          role="img"
          [attr.aria-label]="aria()"
          (pointermove)="point($event)"
          (pointerleave)="at.set(null)"
          (blur)="at.set(null)"
          (keydown)="key($event)"
        >
          <svg class="cmp-svg" [attr.viewBox]="'0 0 ' + box.w + ' ' + box.h" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient [attr.id]="fill" x1="0" x2="0" y1="0" y2="1">
                <stop class="cmp-stop a" offset="0"></stop>
                <stop class="cmp-stop b" offset="1"></stop>
              </linearGradient>
            </defs>
            @for (t of c.ticks; track $index) {
              <line class="cmp-grid-l" x1="0" [attr.x2]="box.w" [attr.y1]="t.y" [attr.y2]="t.y"></line>
            }
            @if (c.hour8 !== null) {
              <line class="cmp-h8" [attr.x1]="c.hour8" [attr.x2]="c.hour8" [attr.y1]="box.top" [attr.y2]="box.h"></line>
            }
            @for (s of c.series; track s.code; let last = $last) {
              <g class="cmp-ser" [style.--c]="s.color" [style.--i]="$index">
                @if (s.area) {
                  <path class="cmp-area" [attr.d]="s.area" [attr.fill]="'url(#' + fill + ')'"></path>
                }
                <path class="cmp-line" [class.top]="last" [attr.d]="s.d" pathLength="1"></path>
              </g>
            }
            @if (i !== null) {
              <line class="cmp-guide" [attr.x1]="c.xs[i]" [attr.x2]="c.xs[i]" [attr.y1]="box.top" [attr.y2]="box.h"></line>
            }
          </svg>
          @if (c.hour8 !== null) {
            <span class="cmp-h8-tag" [style.--x]="c.hour8 / box.w">{{ h8 }}</span>
          }
          @if (i !== null) {
            @for (s of c.series; track s.code) {
              @if (s.points[i]; as p) {
                <i class="cmp-dot" [style.--c]="s.color" [style.--x]="p.x / box.w" [style.--y]="p.y / box.h"></i>
              }
            }
          }
          @if (tip(); as tp) {
            <div class="cmp-tip" [style.--x]="tp.x" [class.end]="tp.x > 0.6" aria-hidden="true">
              <b>{{ tp.title }}</b>
              @for (r of tp.rows; track r.year) {
                <span [style.--c]="r.color"><i></i>{{ r.year | digits }}<em>{{ r.text }}</em></span>
              }
            </div>
          }
        </div>
        <div class="cmp-xls" aria-hidden="true">
          @for (l of c.labels; track $index) {
            <span class="cmp-xl" [class.minor]="l.minor" [style.--x]="l.f">{{ l.text }}</span>
          }
        </div>
      </div>
      <footer class="cmp-legend">
        @for (s of c.series; track s.code) {
          <span [style.--c]="s.color"><i></i>{{ s.year | digits }}</span>
        }
        @if (c.hour8 !== null) {
          <span class="cmp-note">{{ 'cmpHour8' | cmpT: { h: h8 } }}</span>
        }
      </footer>
      <p class="mj-sr" aria-live="polite">{{ said() }}</p>
    } @else {
      <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpHoursComponent {
  readonly els = input.required<readonly CmpElection[]>();
  readonly mode = input<HoursMode>('cum');
  readonly modeChange = output<HoursMode>();

  protected readonly box = HOURS_BOX;
  protected readonly fill = uid('cmp-fill');
  protected readonly h8 = hourStr(8);
  protected readonly chart = computed(() => hoursChart(this.els(), this.mode()));
  protected readonly at = signal<number | null>(null);

  protected readonly aria = computed(() =>
    cmp('cmpHoursAria', { m: cmp(this.mode() === 'cum' ? 'cmpHoursCum' : 'cmpHoursPer') }),
  );
  protected readonly tip = computed(() => {
    const c = this.chart(),
      i = this.at();
    if (!c || i === null || i >= c.axis.length) return null;
    return {
      x: c.xs[i]! / this.box.w,
      title: cmp('cmpHourAt', { h: hourStr(c.axis[i]!) }),
      rows: c.series.map((s) => {
        const p = s.points[i];
        return { year: s.year, color: s.color, text: p ? pct(p.v) : '—' };
      }),
    };
  });
  protected readonly said = computed(() => {
    const t = this.tip();
    return t ? t.title + ': ' + t.rows.map((r) => r.text).join(' · ') : '';
  });

  protected point(e: PointerEvent): void {
    const c = this.chart(),
      el = e.currentTarget as HTMLElement;
    if (!c) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    this.at.set(nearestHour(c.xs, ((e.clientX - r.left) / r.width) * this.box.w));
  }
  protected key(e: KeyboardEvent): void {
    const c = this.chart();
    if (!c) return;
    const n = c.axis.length,
      i = this.at();
    const to =
      e.key === 'ArrowRight'
        ? Math.min(n - 1, (i ?? -1) + 1)
        : e.key === 'ArrowLeft'
          ? Math.max(0, (i ?? n) - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    this.at.set(to);
  }
}
