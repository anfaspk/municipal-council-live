import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { name } from '../../../domain/format';
import { dirOf } from '../../../domain/locale';
import { REGIONS, regionName, regionWils } from '../../../domain/places/places';
import { keyOf } from '../../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../../shared/ui/brand';
import { IconComponent, IconSpriteComponent } from '../../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../../shared/ui/lang-switch.component';
import { loadTheme, saveTheme, type Theme } from '../../command-center/theme-pref';
import { HourlyPanelComponent } from '../hourly/hourly-panel.component';
import { LiveCompareStore } from '../hourly/live-compare.store';
import { placeName } from './ds-charts-more';
import { StListComponent } from './st-list.component';
import { StRankComponent, StSexesComponent } from './st-compare.component';
import { StHoursComponent } from './st-hours.component';
import { StOverviewComponent } from './st-overview.component';
import { StPlacesComponent } from './st-places.component';
import { ST_TABS, StTab } from './stats-address';
import { stT, StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'app-root',
  imports: [
    IconSpriteComponent,
    IconComponent,
    LangSwitchComponent,
    StTPipe,
    StOverviewComponent,
    StListComponent,
    StRankComponent,
    StSexesComponent,
    StHoursComponent,
    StPlacesComponent,
    HourlyPanelComponent,
  ],
  templateUrl: './stats.component.html',
  styleUrl: './stats.scss',
  host: { class: 'mj-root st-root', '(document:keydown)': 'esc($event)' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsComponent {
  protected readonly state = inject(StatsState);
  protected readonly live = inject(LiveCompareStore);
  protected readonly theme = signal<Theme>(loadTheme() ?? this.pageTheme());
  protected readonly tabs = ST_TABS;
  protected readonly tabIcon = { dis: 'people', year: 'badge', hours: 'trend' } as const;
  protected readonly tabName = { dis: 'stTabDis', year: 'stTabYear', hours: 'stTabHours' } as const;
  protected readonly updatedAt = computed(() =>
    this.state.hours() ? this.live.updatedAt() : this.state.store.updatedAt(),
  );
  protected readonly stale = computed(() => !this.state.hours() && this.state.store.stale());
  protected readonly logo = computed(() => (this.theme() === 'night' ? LOGO_DARK : LOGO));
  protected readonly moi = computed(() => (this.theme() === 'night' ? MOI_LOGO_DARK : MOI_LOGO));
  protected readonly langKey = computed(() => [{ l: this.state.lang() }]);

  protected readonly govs = computed(() => {
    this.state.lang();
    return REGIONS.map((r) => ({ id: String(r.id), name: regionName(r.id) }));
  });
  protected readonly wils = computed(() => {
    this.state.lang();
    const g = this.state.gov();
    return g === null ? [] : regionWils(g).map((w) => ({ id: String(w.id), name: name(w) }));
  });
  protected readonly govKey = computed(() => String(this.state.gov() ?? ''));
  protected readonly wilKey = computed(() =>
    this.state.hours() ? '' : String(this.state.wil() ?? ''),
  );
  protected readonly crumbs = computed(() => {
    this.state.lang();
    const g = this.state.gov(),
      w = this.state.wil();
    return [
      { level: 0, name: stT('stOman') },
      ...(g === null ? [] : [{ level: 1, name: placeName({ scope: 'region', id: g }) }]),
      ...(w === null || this.state.hours()
        ? []
        : [{ level: 2, name: placeName({ scope: 'wilayat', id: w }) }]),
    ];
  });
  private readonly titles = {
    dis: 'stTitleDis',
    year: 'stTitleYear',
    hours: 'stTitleHours',
  } as const;
  protected readonly subs = { dis: 'stSubDis', year: 'stSubYear', hours: 'stSubHours' } as const;
  protected readonly title = computed(() => stT(this.titles[this.state.tab()]));

  constructor() {
    effect(() => document.documentElement.setAttribute('data-theme', this.theme()));
    effect(() => {
      this.state.lang();
      document.title = this.title() + ' · ' + stT('stPage');
    });
  }

  private pageTheme(): Theme {
    return document.documentElement.getAttribute('data-theme') === 'daylight'
      ? 'daylight'
      : 'night';
  }
  protected toggleTheme(): void {
    const next: Theme = this.theme() === 'night' ? 'daylight' : 'night';
    this.theme.set(next);
    saveTheme(next);
  }

  protected readonly backHref = computed(() => (this.state.lang() === 'en' ? '/?lang=en' : '/'));
  protected back(e: MouseEvent): void {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!fromApp(document.referrer) || history.length < 2) return;
    e.preventDefault();
    history.back();
  }

  protected crumb(level: number): void {
    if (level === 0) this.state.pickGov(null);
    else if (level === 1) this.state.pickWil(null);
  }
  protected pickGov(e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.state.pickGov(v === '' ? null : Number(v));
  }
  protected pickWil(e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.state.pickWil(v === '' ? null : Number(v));
  }
  protected pickTab(tab: StTab): void {
    this.state.pickTab(tab);
  }
  protected tabKey(e: KeyboardEvent): void {
    const rtl = dirOf() === 'rtl',
      k = keyOf(e),
      i = ST_TABS.indexOf(this.state.tab()),
      n = ST_TABS.length,
      next = rtl ? 'ArrowLeft' : 'ArrowRight',
      back = rtl ? 'ArrowRight' : 'ArrowLeft';
    const to =
      k === next
        ? (i + 1) % n
        : k === back
          ? (i - 1 + n) % n
          : k === 'Home'
            ? 0
            : k === 'End'
              ? n - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    this.pickTab(ST_TABS[to]!);
    document.getElementById('st-tab-' + ST_TABS[to])?.focus();
  }
  protected esc(e: KeyboardEvent): void {
    if (keyOf(e) === 'Escape' && this.state.litOn() !== null) this.state.lit.set(null);
  }
}

function fromApp(referrer: string): boolean {
  try {
    const u = new URL(referrer);
    return u.origin === location.origin && !/^\/internal(\/|$)/i.test(u.pathname);
  } catch {
    return false;
  }
}
