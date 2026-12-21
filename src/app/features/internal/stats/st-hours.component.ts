import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { hourStr } from '../../../domain/format';
import { listSep } from '../../../domain/locale';
import { keyOf } from '../../../shared/motion/screen-keys';
import { hoursOf } from './ds-charts-more';
import { hourTip } from './ds-tips';
import { itemName } from './ds.view';
import { StTipComponent } from './st-tip.component';
import { stT, StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'section[stHours]',
  imports: [StTipComponent, StTPipe],
  host: { class: 'st-card st-hours', '[attr.aria-label]': 'label' },
  template: `@let h = hours();
    <header class="st-ch">
      <h3>{{ 'stHours' | stT }}</h3>
      <span class="st-gap"></span>
      <span class="sum"
        >{{ 'stHoursTot' | stT }} <b class="mj-num">{{ h.total }}</b></span
      >
      <span class="sum"
        >{{ 'stPeak' | stT }} <b class="mj-num">{{ h.peak }}</b></span
      >
      <span class="cum" aria-hidden="true"><i></i>{{ 'stCum' | stT }}</span>
    </header>
    @if (h.cols.length) {
      <div class="st-plot" dir="ltr">
        <ol
          class="st-hcols"
          tabindex="0"
          data-keys
          [attr.aria-label]="'stHoursChart' | stT"
          (pointermove)="point($event)"
          (pointerleave)="hour.set(-1)"
          (blur)="hour.set(-1)"
          (keydown)="key($event)"
        >
          @for (c of h.cols; track c.h; let i = $index) {
            <li [class.top]="c.top" [class.on]="hour() === i" [attr.data-i]="i" [attr.aria-label]="c.aria">
              <b class="mj-num">{{ c.value }}</b>
              <span class="t"
                ><span class="stack" [style.--k]="c.k" [style.--j]="i">
                  @for (s of c.segs; track s.id) {
                    <i [class]="s.tone" [style.--k]="s.k"></i>
                  }
                </span></span
              >
              <span class="x mj-num">{{ c.label }}</span>
            </li>
          }
        </ol>
        <svg class="st-cumln" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline [attr.points]="h.line"></polyline>
        </svg>
        @if (tip(); as t) {
          <div stTip class="hour" [class.end]="x() > 0.5" [style.--x]="x()" [tip]="t"></div>
        }
      </div>
      <span class="mj-sr" aria-live="polite">{{ sr() }}</span>
      @if (h.eight) {
        <p class="st-foot">{{ eight }}</p>
      }
    } @else {
      <p class="st-none">{{ 'stNoVotes' | stT }}</p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StHoursComponent {
  protected readonly state = inject(StatsState);
  protected readonly label = stT('stHours');
  protected readonly eight = stT('stEight', { h: hourStr(8) });
  protected readonly hours = computed(() => {
    const d = this.state.data();
    return d
      ? hoursOf(d, this.state.litOn())
      : { cols: [], line: '', total: '—', peak: '—', eight: false };
  });
  protected readonly sub = computed(() => {
    const d = this.state.data(),
      id = this.state.litOn(),
      it = d && id !== null ? d.items.find((i) => i.id === id) : undefined;
    return d && it
      ? itemName(d.tab, it)
      : stT(this.state.tab() === 'dis' ? 'stAllTypes' : 'stAllYears');
  });
  protected readonly hour = signal(-1);
  protected readonly tip = computed(() => {
    const d = this.state.data(),
      i = this.hour();
    return d && i >= 0 ? hourTip(d, 'all', this.state.litOn(), i) : null;
  });
  protected readonly x = computed(
    () => (this.hour() + 0.5) / Math.max(1, this.hours().cols.length),
  );
  protected readonly sr = signal('');

  protected point(e: PointerEvent): void {
    const li = (e.target as Element).closest<HTMLElement>('[data-i]');
    if (li) this.hour.set(Number(li.dataset['i']));
  }
  protected key(e: KeyboardEvent): void {
    const n = this.hours().cols.length - 1,
      at = this.hour(),
      k = keyOf(e);
    const to =
      k === 'ArrowRight'
        ? at + 1
        : k === 'ArrowLeft'
          ? at < 0
            ? n
            : at - 1
          : k === 'Home'
            ? 0
            : k === 'End'
              ? n
              : null;
    if (to === null || n < 0) return;
    e.preventDefault();
    this.hour.set(Math.max(0, Math.min(n, to)));
    const t = this.tip();
    if (t) this.sr.set([t.title, ...t.lines.map((l) => l.label + ' ' + l.value)].join(listSep()));
  }
}
