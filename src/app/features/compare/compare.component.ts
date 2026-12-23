import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { Fullscreen } from '../../core/screen/fullscreen';
import { ScreenState } from '../../core/screen/screen.state';
import { CmpPlace, CompareStore, keyOf as placeKeyOf } from '../../data/compare.store';
import {
  CmpCode,
  CmpElection,
  LIVE_CODE,
  sortRows,
  turnoutOf,
  UnitSort,
  unitRows,
} from '../../domain/compare/compare';
import { digits, name, pct, pctNum } from '../../domain/format';
import { regionName, REGIONS, regionWils, WILAYAT } from '../../domain/places/places';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { keyOf } from '../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { trapTab } from '../../shared/ui/focus-trap';
import { IconComponent } from '../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { StatTab, StatTabsComponent } from '../../shared/ui/stat-tabs.component';
import { CmpAgesComponent } from './cmp-ages.component';
import { CmpCardsComponent } from './cmp-cards.component';
import { CmpGenderComponent } from './cmp-gender.component';
import { CmpMetricsComponent } from './cmp-metrics.component';
import { CmpHoursComponent } from './cmp-hours.component';
import { CmpPyramidComponent } from './cmp-pyramid.component';
import { CmpTPipe } from './cmp-t.pipe';
import { CmpUnitsComponent } from './cmp-units.component';
import { CmpVolumeComponent } from './cmp-volume.component';
import { cmp } from './compare-strings';
import { electionViews, headlineOf, HoursMode, labelOf } from './compare.model';

const OMAN: CmpPlace = { scope: 'overall', id: 0 };

@Component({
  selector: 'div.cmp-root',
  imports: [
    IconComponent,
    LangSwitchComponent,
    StatTabsComponent,
    CmpTPipe,
    CmpCardsComponent,
    CmpMetricsComponent,
    CmpHoursComponent,
    CmpGenderComponent,
    CmpAgesComponent,
    CmpUnitsComponent,
    CmpVolumeComponent,
    CmpPyramidComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'compare' }],
  host: {
    tabindex: '-1',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
    '(document:keydown)': 'onKey($event)',
  },
  templateUrl: './compare.component.html',
  styleUrls: ['./compare.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompareComponent {
  private readonly screen = inject(ScreenState);
  protected readonly full = inject(Fullscreen);
  protected readonly store = inject(CompareStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = cmp('cmpTitle');
  protected readonly logos = { moi: MOI_LOGO, moiDark: MOI_LOGO_DARK, el: LOGO, elDark: LOGO_DARK };
  protected readonly govs = REGIONS.map((r) => ({ id: r.id, name: regionName(r.id) }));

  protected readonly isOpen = signal(false);
  protected readonly place = signal<CmpPlace>(OMAN);
  protected readonly hidden = signal<ReadonlySet<CmpCode>>(new Set());
  protected readonly mode = signal<HoursMode>('hour');
  protected readonly sort = signal<UnitSort>('order');
  protected readonly say = signal('');

  protected readonly gov = computed(() => {
    const p = this.place();
    if (p.scope === 'region') return p.id;
    return p.scope === 'wilayat' ? (WILAYAT.find((w) => w.id === p.id)?.region ?? null) : null;
  });
  protected readonly wil = computed(() =>
    this.place().scope === 'wilayat' ? this.place().id : null,
  );
  protected readonly wils = computed(() => {
    const g = this.gov();
    return g === null ? [] : regionWils(g).map((w) => ({ id: w.id, name: name(w) }));
  });
  protected readonly placeName = computed(() => {
    const g = this.gov(),
      w = this.wil();
    if (w !== null) return name(WILAYAT.find((x) => x.id === w));
    return g === null ? cmp('cmpOman') : regionName(g);
  });

  protected readonly all = computed(() => this.store.data()?.elections ?? []);
  protected readonly els = computed(() => {
    const h = this.hidden();
    return this.all().filter((e) => !h.has(e.code));
  });
  protected readonly views = computed(() => electionViews(this.els()));
  protected readonly placeKey = computed(() => placeKeyOf(this.place()));
  protected readonly liveEl = computed(() =>
    this.store.live() ? (this.all().find((e) => e.code === LIVE_CODE) ?? null) : null,
  );
  protected readonly liveChip = computed(() => {
    const e = this.liveEl(),
      t = this.store.updatedAt();
    return e && t ? cmp('cmpLiveChip', { y: digits(e.year), t }) : '';
  });
  protected readonly liveRun = computed(() => {
    const e = this.liveEl();
    return e && !this.hidden().has(e.code) ? e.code : null;
  });
  protected readonly liveHours = computed(() => {
    const e = this.liveEl();
    return e && !this.hidden().has(e.code) ? cmp('cmpHoursLive', { y: digits(e.year) }) : '';
  });
  protected readonly head = computed(() => headlineOf(this.views()));
  protected readonly headText = computed(() => {
    const h = this.head();
    if (!h) return '';
    return cmp(h.key, {
      a: h.a,
      b: h.b,
      p: h.key === 'cmpHeadOne' ? pct(h.turnout) : pctNum(h.pts),
    });
  });
  protected elLabel(e: CmpElection): string {
    return labelOf(e);
  }
  protected chipTurnout(e: CmpElection): string {
    const t = turnoutOf(e);
    return t === null ? '—' : pct(t);
  }
  protected readonly bestText = computed(() => {
    const b = this.head()?.best;
    return b && b.turnout !== null ? cmp('cmpBest', { y: b.label, p: pct(b.turnout) }) : '';
  });
  protected readonly waitMc4 = computed(
    () => this.store.load() === 'ready' && !this.all().some((e) => e.code === 'MC4'),
  );
  protected readonly rows = computed(() => sortRows(unitRows(this.els()), this.sort()));
  protected readonly unitKind = computed((): 'gov' | 'wil' | null =>
    this.place().scope === 'overall' ? 'gov' : this.place().scope === 'region' ? 'wil' : null,
  );

  constructor() {
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () => this.host.querySelector<HTMLElement>('.cmp-bar'),
    });
    effect(() => {
      const on = this.screen.is('compare');
      untracked(() => (on ? this.open() : this.shut()));
    });
    effect(() => {
      const p = this.isOpen() ? this.place() : null;
      untracked(() => this.store.watch(p));
      if (p) {
        const g = this.gov(),
          w = this.wil();
        untracked(() => this.screen.compareAddress(g === null ? null : String(g), w));
      }
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(null));
  }

  private open(): void {
    this.isOpen.set(true);
    const link = this.screen.takeBootWil(),
      boot = this.screen.bootRegion;
    if (link) this.place.set({ scope: 'wilayat', id: link.wil });
    else if (boot && boot !== 'nat' && REGIONS.some((r) => String(r.id) === boot))
      this.place.set({ scope: 'region', id: +boot });
    afterNextRender(() => this.host.focus({ preventScroll: true }), { injector: this.injector });
  }
  private shut(): void {
    this.isOpen.set(false);
  }

  protected tab(k: StatTab): void {
    this.screen.show(k);
  }

  protected close(): void {
    this.screen.leave('compare');
  }

  protected go(p: CmpPlace): void {
    this.place.set(p);
    this.sort.set('order');
    this.say.set(cmp('cmpSay', { p: this.placeName() }));
  }
  protected value(e: Event): string {
    return (e.target as HTMLSelectElement).value;
  }
  protected pickGov(v: string): void {
    this.go(v ? { scope: 'region', id: +v } : OMAN);
  }
  protected pickWil(v: string): void {
    const g = this.gov();
    if (v) this.go({ scope: 'wilayat', id: +v });
    else if (g !== null) this.go({ scope: 'region', id: g });
  }
  protected openUnit(id: number): void {
    this.go({ scope: this.unitKind() === 'gov' ? 'region' : 'wilayat', id });
  }
  protected up(): boolean {
    const p = this.place(),
      g = this.gov();
    if (p.scope === 'wilayat' && g !== null) this.go({ scope: 'region', id: g });
    else if (p.scope === 'region') this.go(OMAN);
    else return false;
    return true;
  }

  protected toggle(code: CmpCode): void {
    const h = new Set(this.hidden());
    if (h.has(code)) h.delete(code);
    else if (this.all().filter((e) => !h.has(e.code)).length > 1) h.add(code);
    else return this.say.set(cmp('cmpKeep'));
    this.hidden.set(h);
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('compare') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = !!target?.closest('input, select, textarea');
    if (e.key === 'Tab') return trapTab(this.host, e, 'button, select, [tabindex="0"]');
    if (keyOf(e) === 'Escape') {
      e.preventDefault();
      if (!this.up()) this.close();
      return;
    }
    if (!field && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      this.full.toggle();
    }
  }
}
