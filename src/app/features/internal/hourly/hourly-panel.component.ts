import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { CmpCode } from '../../../domain/compare/compare';
import { fmt } from '../../../domain/format';
import { dirOf, listSep } from '../../../domain/locale';
import { keyOf } from '../../../shared/motion/screen-keys';
import { HourlyChartComponent } from './hourly-chart.component';
import { hourlyClock } from './hourly-clock';
import { hvT } from './hourly-strings';
import { axisOf, byYear, hourlyOf, liveIndex, olderOf } from './hourly.model';
import { colsOf, kpisOf, legendOf, linesOf, logOf, termOf, tipOf } from './hourly.view';
import { LiveCompareStore, livePlace } from './live-compare.store';

@Component({
  selector: 'div[mfHvPanel]',
  imports: [HourlyChartComponent],
  host: { class: 'mf-hv' },
  templateUrl: './hourly-panel.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyPanelComponent {
  readonly gov = input<number | null>(null);
  readonly wil = input<number | null>(null);

  protected readonly mf = hvT;
  protected readonly store = inject(LiveCompareStore);
  private readonly clock = hourlyClock();
  protected readonly dir = dirOf();

  private readonly year = this.clock.year;
  private readonly dayClock = this.clock.day;
  private readonly els = computed(() => byYear(this.store.data()?.elections ?? []));

  protected readonly cum = signal(false);
  private readonly picked = signal<ReadonlySet<CmpCode> | null>(null);
  private readonly off = computed(() => this.picked() ?? olderOf(this.els()));
  private readonly focus = signal(-1);
  private readonly reading = signal(false);
  protected readonly sr = signal('');

  private readonly all = computed(() =>
    hourlyOf(this.els(), liveIndex(this.els(), this.year()), this.dayClock()),
  );
  protected readonly shown = computed(() => {
    const els = this.els().filter((e) => !this.off().has(e.code));
    return hourlyOf(els, liveIndex(els, this.year()), this.dayClock());
  });
  private readonly axis = computed(() => {
    const x = this.shown();
    return axisOf(this.cum() ? x.cumTop : x.top);
  });
  protected readonly cols = computed(() => colsOf(this.shown(), this.cum(), this.axis().max, 1));
  protected readonly lines = computed(() =>
    this.cum() ? linesOf(this.shown(), this.axis().max) : null,
  );
  protected readonly ticks = computed(() => this.axis().ticks.map(fmt));
  protected readonly kpis = computed(() => kpisOf(this.shown()));
  protected readonly log = computed(() => logOf(this.shown()));
  protected readonly legend = computed(() => {
    const els = this.els(),
      off = this.off(),
      shown = els.length - off.size;
    return legendOf(this.all()).map((l, i) => {
      const e = els[i]!,
        on = !off.has(e.code);
      return {
        ...l,
        code: e.code,
        term: termOf(e),
        on,
        last: on && shown === 1,
        hint: hvT(on ? 'hvHide' : 'hvShow', { y: l.label }),
      };
    });
  });
  protected readonly hidden = computed(() => this.off().size);
  protected readonly at = computed(() => {
    const n = this.shown().hours.length,
      f = this.focus();
    return f >= 0 ? Math.min(f, n - 1) : Math.max(0, this.shown().last);
  });
  protected readonly lit = computed(() => (this.reading() ? this.at() : -1));
  protected readonly tip = computed(() =>
    this.reading() ? tipOf(this.shown(), this.at(), this.cum()) : null,
  );
  protected readonly tipX = computed(() => (this.at() + 0.5) / this.shown().hours.length);
  protected readonly tipEnd = computed(() => this.tipX() > 0.5);

  constructor() {
    effect(() => {
      const at = livePlace(this.gov(), this.wil());
      untracked(() => {
        this.focus.set(-1);
        this.reading.set(false);
        this.store.watch(at);
      });
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(undefined));
  }

  protected setCum(on: boolean): void {
    this.cum.set(on);
  }
  protected toggle(code: CmpCode): void {
    const off = new Set(this.off());
    if (off.has(code)) off.delete(code);
    else if (this.els().length - off.size > 1) off.add(code);
    this.picked.set(off);
  }

  protected showAll(): void {
    this.picked.set(new Set());
  }

  protected point(e: PointerEvent | MouseEvent): void {
    const g = (e.target as Element).closest<HTMLElement>('.mf-hvg');
    if (!g) return;
    this.focus.set(Number(g.dataset['i']));
    this.reading.set(true);
  }
  protected leave(): void {
    this.focus.set(-1);
    this.reading.set(false);
  }
  protected pick(i: number): void {
    this.focus.set(i);
    this.reading.set(true);
    this.say();
  }
  protected key(e: KeyboardEvent): void {
    const n = this.shown().hours.length - 1,
      at = this.at(),
      k = keyOf(e);
    const to =
      k === 'ArrowRight'
        ? at + 1
        : k === 'ArrowLeft'
          ? at - 1
          : k === 'Home'
            ? 0
            : k === 'End'
              ? n
              : null;
    if (to === null) return;
    e.preventDefault();
    this.pick(Math.max(0, Math.min(n, to)));
  }
  private say(): void {
    const tp = this.tip();
    if (tp)
      this.sr.set(
        [tp.range, ...tp.rows.map((r) => r.label + ' ' + r.value), tp.say]
          .filter(Boolean)
          .join(listSep()),
      );
  }
}
