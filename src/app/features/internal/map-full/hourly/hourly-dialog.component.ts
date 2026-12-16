import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  model,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../../core/i18n/i18n';
import { CmpCode, CmpElection } from '../../../../domain/compare/compare';
import { fmt } from '../../../../domain/format';
import { dirOf, listSep } from '../../../../domain/locale';
import { REGIONS, regionName } from '../../../../domain/places/places';
import { keyOf } from '../../../../shared/motion/screen-keys';
import { IconComponent } from '../../../../shared/ui/icon.component';
import { mfT } from '../map-full-strings';
import { HourlyChartComponent } from './hourly-chart.component';
import { axisOf, hourlyOf, liveIndex, olderOf } from './hourly.model';
import { colsOf, kpisOf, legendOf, linesOf, logOf, termOf, tipOf } from './hourly.view';
import { LiveLoad } from './live-compare.store';

@Component({
  selector: 'dialog[mfHvDialog]',
  imports: [HourlyChartComponent, IconComponent],
  host: {
    class: 'mf-hv',
    '[attr.aria-label]': 'title()',
    '(cancel)': 'cancel($event)',
    '(click)': 'backdrop($event)',
    '(keydown)': 'esc($event)',
  },
  templateUrl: './hourly-dialog.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyDialogComponent {
  readonly open = model(false);
  readonly region = model<number | null>(null);
  readonly els = input<readonly CmpElection[]>([]);
  readonly load = input<LiveLoad>('loading');
  readonly year = input(0);
  readonly clock = input(-1);
  readonly place = input('');
  readonly updatedAt = input<string | null>(null);
  readonly voting = input(false);

  protected readonly mf = mfT;
  protected readonly closeL = t('close');
  protected readonly dir = dirOf();
  protected readonly title = computed(() => mfT('hvBigT'));
  protected readonly regions = [
    { id: '', name: mfT('national') },
    ...REGIONS.map((r) => ({ id: String(r.id), name: regionName(r.id) })),
  ];
  protected readonly regionKey = computed(() => String(this.region() ?? ''));
  private readonly el: HTMLDialogElement = inject(ElementRef).nativeElement;

  protected readonly cum = signal(false);
  private readonly picked = signal<ReadonlySet<CmpCode> | null>(null);
  private readonly off = computed(() => this.picked() ?? olderOf(this.els()));
  private readonly focus = signal(-1);
  private readonly reading = signal(false);
  protected readonly sr = signal('');

  private readonly all = computed(() =>
    hourlyOf(this.els(), liveIndex(this.els(), this.year()), this.clock()),
  );
  protected readonly shown = computed(() => {
    const els = this.els().filter((e) => !this.off().has(e.code));
    return hourlyOf(els, liveIndex(els, this.year()), this.clock());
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
        hint: mfT(on ? 'hvHide' : 'hvShow', { y: l.label }),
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
      const on = this.open();
      untracked(() => (on ? this.show() : this.hide()));
    });
  }

  private show(): void {
    if (this.el.open) return;
    this.picked.set(null);
    this.focus.set(-1);
    this.reading.set(false);
    this.el.showModal();
  }
  private hide(): void {
    if (this.el.open) this.el.close();
  }
  protected close(): void {
    this.open.set(false);
  }
  protected cancel(e: Event): void {
    e.preventDefault();
    this.close();
  }
  protected backdrop(e: MouseEvent): void {
    if (e.target === this.el) this.close();
  }
  protected esc(e: KeyboardEvent): void {
    if (keyOf(e) !== 'Escape') return;
    e.preventDefault();
    this.close();
  }

  protected pickRegion(e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.focus.set(-1);
    this.reading.set(false);
    this.region.set(v === '' ? null : Number(v));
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
