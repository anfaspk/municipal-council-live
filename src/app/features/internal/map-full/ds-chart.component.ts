import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { lang } from '../../../domain/locale';
import { HourlyMiniComponent } from '../hourly/hourly-mini.component';
import { hvT } from '../hourly/hourly-strings';
import { DsStore } from '../stats/ds.store';
import { DS_OMAN } from '../stats/ds.types';
import type { StTab } from '../stats/stats-address';
import { dsBarsOf, statsHref } from './ds-chart.model';
import { mfT } from './map-full-strings';

const SHIFT_MS = 10_000;

@Component({
  selector: 'section[mfDsChart]',
  imports: [HourlyMiniComponent],
  host: {
    class: 'mf-card mj-glass mf-dsx',
    '(click)': 'go($event)',
    '(pointerenter)': 'hover.set(true)',
    '(pointerleave)': 'hover.set(false)',
    '(focusin)': 'focus.set(true)',
    '(focusout)': 'focusOut($event)',
  },
  template: `@let b = bars();
    <div class="mf-dsseg" role="radiogroup" [attr.aria-label]="mf('dsCardT')">
      @for (t of tabs; track t) {
        <button type="button" role="radio" [attr.aria-checked]="tab() === t" (click)="tab.set(t)">
          {{ mf(tabName[t]) }}
        </button>
      }
    </div>
    <header class="mf-ch">
      <h3>
        <a class="mf-dsgo" [href]="href()" [title]="mf('dsCardGo')">{{ title() }}</a>
      </h3>
      @if (b?.head; as h) {
        <span class="mj-num">{{ h }}</span>
      }
    </header>
    @if (tab() === 'hours') {
      <div mfHvMini [gov]="gov()"></div>
    } @else if (b && b.rows.length) {
      <ol class="mf-dsbars" [class.many]="b.rows.length > 8">
        @for (r of b.rows; track r.id) {
          <li [class.top]="r.top" role="img" [attr.aria-label]="r.aria">
            <span class="n" aria-hidden="true">{{ r.name }}</span
            ><span class="bar" aria-hidden="true"><i [style.--k]="r.k"></i></span
            ><b class="mj-num" aria-hidden="true">{{ r.pct }}</b>
          </li>
        }
      </ol>
    } @else {
      <p class="mf-dsnote">
        {{
          mf(
            store.load() === 'failed' ? 'dsChFailed' : store.load() === 'ready' ? 'dsChNone' : 'dsChLoading'
          )
        }}
      </p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DsChartComponent {
  readonly gov = input<number | null>(null);

  protected readonly mf = mfT;
  protected readonly store = inject(DsStore);
  protected readonly tabs: readonly StTab[] = ['hours', 'dis', 'year'];
  protected readonly tabName = {
    hours: 'dsChTabHours',
    dis: 'dsChTabDis',
    year: 'dsChTabYear',
  } as const;
  protected readonly tab = signal<StTab>('hours');
  protected readonly title = computed(() => {
    const t = this.tab();
    return t === 'hours' ? hvT('hvTitle') : mfT(t === 'dis' ? 'dsChDis' : 'dsChYear');
  });
  private readonly en = lang() === 'en';

  protected readonly bars = computed(() => {
    const d = this.store.data();
    return d && d.tab === this.tab() ? dsBarsOf(d) : null;
  });
  protected readonly href = computed(() => statsHref(this.gov(), this.tab(), this.en));

  protected readonly hover = signal(false);
  protected readonly focus = signal(false);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  protected focusOut(e: FocusEvent): void {
    if (!(e.relatedTarget instanceof Node && this.host.contains(e.relatedTarget)))
      this.focus.set(false);
  }

  protected go(e: MouseEvent): void {
    const at = e.target instanceof Element ? e.target : null;
    if (e.defaultPrevented || at?.closest('a, button, .mf-dsseg')) return;
    location.assign(this.href());
  }

  constructor() {
    effect(() => {
      const g = this.gov(),
        tab = this.tab(),
        ask =
          tab === 'hours'
            ? undefined
            : {
                tab,
                at: g === null ? DS_OMAN : { scope: 'region' as const, id: g },
                age: '21plus' as const,
              };
      untracked(() => this.store.watch(ask));
    });
    effect((onCleanup) => {
      const tab = this.tab();
      if (this.hover() || this.focus()) return;
      const timer = setTimeout(() => {
        const i = this.tabs.indexOf(tab);
        this.tab.set(this.tabs[(i + 1) % this.tabs.length]!);
      }, SHIFT_MS);
      onCleanup(() => clearTimeout(timer));
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(undefined));
  }
}
