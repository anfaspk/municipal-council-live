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
import { keyOf as placeKeyOf } from '../../data/compare.store';
import { CmpElection, turnoutOf } from '../../domain/compare/compare';
import { digits, pct, pctNum } from '../../domain/format';
import { regionName, REGIONS } from '../../domain/places/places';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { LIVE_FIGURES } from '../../shared/motion/live.directive';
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
import { headlineOf, labelOf } from './compare.model';
import { CompareView } from './compare.view';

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
  providers: [
    { provide: FRAME_SCOPE, useValue: 'compare' },
    { provide: LIVE_FIGURES, useValue: false },
  ],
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
  protected readonly view = inject(CompareView);
  protected readonly store = this.view.store;
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = cmp('cmpTitle');
  protected readonly logos = { moi: MOI_LOGO, moiDark: MOI_LOGO_DARK, el: LOGO, elDark: LOGO_DARK };
  protected readonly govs = REGIONS.map((r) => ({ id: r.id, name: regionName(r.id) }));

  protected readonly isOpen = signal(false);

  protected readonly placeKey = computed(() => placeKeyOf(this.view.place()));
  protected readonly liveEl = this.view.liveEl;
  protected readonly liveChip = computed(() => {
    const e = this.liveEl(),
      t = this.store.updatedAt();
    return e && t ? cmp('cmpLiveChip', { y: digits(e.year), t }) : '';
  });
  protected readonly liveRun = this.view.liveRun;
  protected readonly liveHours = this.view.liveHours;
  protected readonly head = computed(() => headlineOf(this.view.views()));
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
    () => this.store.load() === 'ready' && !this.view.all().some((e) => e.code === 'MC4'),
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
      const p = this.isOpen() ? this.view.place() : null;
      untracked(() => this.store.watch(p));
      if (p) {
        const g = this.view.gov(),
          w = this.view.wil();
        untracked(() => this.screen.compareAddress(g === null ? null : String(g), w));
      }
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(null));
  }

  private open(): void {
    this.isOpen.set(true);
    this.view.open(true);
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

  protected value(e: Event): string {
    return (e.target as HTMLSelectElement).value;
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('compare') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = !!target?.closest('input, select, textarea');
    if (e.key === 'Tab') return trapTab(this.host, e, 'button, select, [tabindex="0"]');
    if (keyOf(e) === 'Escape') {
      e.preventDefault();
      if (!this.view.up()) this.close();
      return;
    }
    if (!field && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      this.full.toggle();
    }
  }
}
