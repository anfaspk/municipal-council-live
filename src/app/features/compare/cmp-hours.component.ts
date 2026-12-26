import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CmpCode, CmpElection } from '../../domain/compare/compare';
import { EasePathDirective } from '../../shared/motion/ease-path.directive';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpColsComponent } from './cmp-cols.component';
import { CmpDataTableComponent } from './cmp-data-table.component';
import { CmpViewComponent } from './cmp-view.component';
import { hourColumns, hoursTable, peakPills } from './compare-panels.model';
import { hourStr, pct } from '../../domain/format';
import { uid } from '../../shared/ui/uid';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { colorOf, HOURS_BOX, hoursChart, HoursMode, labelOf, nearestHour } from './compare.model';

@Component({
  selector: 'section[cmpHours]',
  imports: [
    EasePathDirective,
    CmpTPipe,
    IconComponent,
    CmpColsComponent,
    CmpDataTableComponent,
    CmpViewComponent,
  ],
  template: `<header class="cmp-ch">
      <div class="cmp-cht">
        <span class="cmp-ic" aria-hidden="true"><svg [mjIcon]="'trend'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'cmpHoursT' | cmpT }}</h3>
          <p class="mj-panel-title">{{ (mode() === 'cum' ? 'cmpHoursCumS' : 'cmpHoursPerS') | cmpT }}</p>
          @if (live(); as l) {
            <p class="cmp-ch-live"><i aria-hidden="true"></i>{{ l }}</p>
          }
        </div>
      </div>
      <div class="cmp-ch-end">
        <div class="cmp-tabs" role="group" [attr.aria-label]="'cmpMode' | cmpT">
          <button type="button" [attr.aria-pressed]="mode() === 'hour'" (click)="modeChange.emit('hour')">{{ 'cmpHoursPer' | cmpT }}</button>
          <button type="button" [attr.aria-pressed]="mode() === 'cum'" (click)="modeChange.emit('cum')">{{ 'cmpHoursCum' | cmpT }}</button>
        </div>
        <span cmpView [(table)]="table"></span>
      </div>
    </header>
    @if (table()) {
      @if (rows(); as t) {
        <div cmpDataTable [table]="t" [caption]="'cmpHoursPer' | cmpT"></div>
      } @else {
        <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
      }
    } @else if (mode() === 'hour') {
      @if (cols(); as c) {
        <div class="cmp-hscroll"><div cmpCols [chart]="c" [ltr]="true" [aria]="aria()"></div></div>
      } @else {
        <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
      }
    } @else if (chart(); as c) {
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
                  <path class="cmp-area" [dtD]="s.area" [attr.fill]="'url(#' + fill + ')'"></path>
                }
                <path class="cmp-line" [class.top]="last" [dtD]="s.d" pathLength="1"></path>
                @if (s.run) {
                  <path class="cmp-run-l" [dtD]="s.run"></path>
                }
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
                <span [style.--c]="r.color"><i></i>{{ r.label }}<em>{{ r.text }}</em></span>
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
      <p class="mj-sr" aria-live="polite">{{ said() }}</p>
    } @else {
      <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
    }
    <footer class="cmp-hfoot">
      <div class="cmp-legend">
        @for (e of els(); track e.code) {
          <span [style.--c]="color(e)"><i></i>{{ label(e) }}</span>
        }
      </div>
      @if (peaks().length) {
        <ul class="cmp-peaks" [attr.aria-label]="'cmpPeaks' | cmpT">
          @for (p of peaks(); track p.code) {
            <li [style.--c]="p.color"><i></i><b>{{ p.label }}</b>{{ 'cmpPeak' | cmpT: { h: p.hour } }}</li>
          }
        </ul>
      }
    </footer>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpHoursComponent {
  readonly els = input.required<readonly CmpElection[]>();
  readonly mode = input<HoursMode>('hour');
  readonly live = input('');
  readonly run = input<CmpCode | null>(null);
  readonly modeChange = output<HoursMode>();

  protected readonly box = HOURS_BOX;
  protected readonly fill = uid('cmp-fill');
  protected readonly h8 = hourStr(8);
  protected readonly chart = computed(() => hoursChart(this.els(), this.mode(), this.run()));
  protected readonly cols = computed(() => hourColumns(this.els(), this.run()));
  protected readonly rows = computed(() => hoursTable(this.els()));
  protected readonly peaks = computed(() => peakPills(this.els()));
  protected readonly has8 = computed(() => !!this.cols()?.groups.some((g) => g.mark));
  protected readonly table = signal(false);
  protected color(e: CmpElection): string {
    return colorOf(e.code);
  }
  protected label(e: CmpElection): string {
    return labelOf(e);
  }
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
        return { year: s.year, label: s.label, color: s.color, text: p ? pct(p.v) : '—' };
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
