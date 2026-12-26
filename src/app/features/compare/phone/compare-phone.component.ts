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
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { ScreenState } from '../../../core/screen/screen.state';
import { digits, name } from '../../../domain/format';
import { regionName, REGIONS, WILAYAT } from '../../../domain/places/places';
import type { FoundPlace } from '../../../domain/places/search';
import { FRAME_SCOPE } from '../../../shared/motion/frame-loop.service';
import { trapTab } from '../../../shared/ui/focus-trap';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { ph } from '../../../shared/ui/phone/ph-strings';
import { PhoneBarComponent } from '../../../shared/ui/phone/phone-bar.component';
import { PhoneHeadComponent } from '../../../shared/ui/phone/phone-head.component';
import { type PhoneTab, phoneTabs } from '../../../shared/ui/phone/phone-tabs';
import { PickComponent, type PickOption } from '../../../shared/ui/phone/pick.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { SkinComponent } from '../../../shared/ui/phone/skin.component';
import { BUILT_TABS } from '../../screens/built-tabs';
import { MenuLines } from '../../screens/menu-lines';
import { CmpAgesComponent } from '../cmp-ages.component';
import { CmpDataTableComponent } from '../cmp-data-table.component';
import { CmpGenderComponent } from '../cmp-gender.component';
import { CmpHoursComponent } from '../cmp-hours.component';
import { CmpMetricsComponent } from '../cmp-metrics.component';
import { CmpPyramidComponent } from '../cmp-pyramid.component';
import { CmpTPipe } from '../cmp-t.pipe';
import { CmpUnitsComponent } from '../cmp-units.component';
import { CmpVolumeComponent } from '../cmp-volume.component';
import { cmp } from '../compare-strings';
import { colorOf } from '../compare.model';
import { CompareView } from '../compare.view';
import { CmpFromPollsDirective } from './cmp-from-polls.directive';
import { CmpSearchComponent } from './cmp-search.component';
import { CmpTermsComponent } from './cmp-terms.component';
import { cmpUrl, shortTerm, termsTable } from './compare-phone.model';

const ALL = '';

@Component({
  selector: 'div[comparePhone]',
  imports: [
    CmpAgesComponent,
    CmpDataTableComponent,
    CmpFromPollsDirective,
    CmpGenderComponent,
    CmpHoursComponent,
    CmpMetricsComponent,
    CmpPyramidComponent,
    CmpSearchComponent,
    CmpTermsComponent,
    CmpTPipe,
    CmpUnitsComponent,
    CmpVolumeComponent,
    PhIconComponent,
    PhoneBarComponent,
    PhoneHeadComponent,
    PickComponent,
    SectionHeadComponent,
    SkinComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'compare' }],
  host: {
    class: 'cmp-root cmp-app on',
    role: 'dialog',
    'aria-modal': 'true',
    'data-scroller': '',
    '[attr.aria-label]': 'label',
    '(document:keydown)': 'onKey($event)',
  },
  styleUrls: ['../compare.scss', './compare-phone.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i>
    <div class="cmp-scroll">
      <header mjPhoneHead [heading]="heading" [sub]="tabName" [busy]="store.refresh.busy()" (refresh)="store.refresh.ask()" (menu)="screen.menu.set(true)"></header>
      <main class="cmp-col" tabindex="-1" [attr.aria-label]="view.placeName()">
        <div class="cmp-ctl">
          <div cmpSearch (pick)="found($event)"></div>
          <div class="cmp-picks">
            <div mjPick icon="map" [label]="'cmpGovPick' | cmpT" [options]="govs" [value]="'' + (view.gov() ?? '')" (valueChange)="view.pickGov($event)"></div>
            <div mjPick icon="town" [label]="'cmpWilPick' | cmpT" [options]="wils()" [value]="'' + (view.wil() ?? '')" (valueChange)="view.pickWil($event)"></div>
          </div>
          @if (view.all().length) {
            <div class="cmp-ebs" role="group" [attr.aria-label]="'cmpElections' | cmpT">
              @for (e of view.all(); track e.code) {<button type="button" class="cmp-eb" [style.--c]="color(e.code)" [attr.aria-pressed]="!view.hidden().has(e.code)" (click)="view.toggle(e.code)"><b>{{ short(e) }}</b><span>{{ digits(e.year) }}</span></button>}
              <button type="button" class="cmp-eb all" [attr.aria-pressed]="!view.hidden().size" (click)="view.showAll()"><svg mjPhIcon="checks"></svg><span>{{ 'cmpAll' | cmpT }}</span></button>
            </div>
          }
        </div>
        @if (store.stale() && store.updatedAt(); as at) {<p class="cmp-old" role="status">{{ 'cmpStale' | cmpT: { t: at } }}</p>}
        @switch (store.load()) {
          @case ('failed') {<section class="cmp-card cmp-none" role="alert"><b>{{ 'cmpFailed' | cmpT }}</b><button type="button" class="cmp-again" (click)="store.retry()">{{ 'cmpRetry' | cmpT }}</button></section>}
          @case ('ready') {
            @if (!view.all().length) {<section class="cmp-card cmp-none" role="status"><p>{{ 'cmpEmpty' | cmpT }}</p></section>} @else {
              <section class="cmp-card cmp-stats">
                <div mjSecHead icon="chart" [heading]="'cmpStats' | cmpT" [line]="view.placeName()" [(table)]="view.table"></div>
                <header class="cmp-part"><h3>{{ 'cmpPartT' | cmpT }}</h3>@if (!view.table()) {<span class="cmp-keys"><span class="cmp-sec-key v"><i></i>{{ 'cmpVoted' | cmpT }}</span><span class="cmp-sec-key n"><i></i>{{ 'cmpNotVoted' | cmpT }}</span></span>}</header>
                @if (view.table()) {<div cmpDataTable [table]="figures()" [caption]="'cmpPartT' | cmpT"></div>} @else {<div cmpTerms [views]="view.views()" [live]="!!view.liveEl()" [at]="store.updatedAt()" [gain]="store.gain()"></div>}
              </section>
              <section class="cmp-mets" cmpMetrics [els]="view.els()"></section>
              <section class="cmp-card" cmpHours cmpFromPolls [els]="view.els()" [mode]="view.mode()" [live]="view.liveHours()" [run]="view.liveRun()" (modeChange)="view.mode.set($event)"></section>
              <section class="cmp-card" cmpVolume [els]="view.els()"></section>
              <section class="cmp-card" cmpGender [els]="view.els()"></section>
              <section class="cmp-card" cmpAges [els]="view.els()"></section>
              @if (view.unitKind(); as k) {<section class="cmp-card" cmpUnits [kind]="k" [els]="view.els()" [rows]="view.rows()" [sort]="view.sort()" (sortChange)="view.sort.set($event)" (open)="unit($event)"></section>}
              @else {<section class="cmp-card" cmpPyramid [els]="view.els()"></section>}
            }
          }
          @default {<section class="cmp-card cmp-none" aria-busy="true"><p role="status">{{ 'cmpLoading' | cmpT }}</p></section>}
        }
      </main>
    </div>
    <nav mjPhoneBar on="compare" [items]="tabs" (go)="tab($event)"></nav>
    <p class="mj-sr" aria-live="polite">{{ view.say() }}</p>`,
})
export class ComparePhoneComponent {
  protected readonly view = inject(CompareView);
  protected readonly store = this.view.store;
  protected readonly screen = inject(ScreenState);
  private readonly menu = inject(MenuLines);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = cmp('cmpTitle');
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabName = ph('phTab-compare');
  protected readonly tabs = phoneTabs(BUILT_TABS);
  protected readonly govs: readonly PickOption[] = [
    { v: ALL, label: cmp('cmpOman') },
    ...REGIONS.map((r) => ({ v: String(r.id), label: regionName(r.id) })),
  ];
  protected readonly wils = computed((): PickOption[] => [
    { v: ALL, label: cmp('cmpAllWils') },
    ...(this.view.gov() === null
      ? WILAYAT.map((w) => ({ id: w.id, name: name(w) }))
      : this.view.wils()
    ).map((w) => ({ v: String(w.id), label: w.name })),
  ]);
  protected readonly figures = computed(() => termsTable(this.view.els(), this.view.views()));
  protected readonly short = shortTerm;
  protected readonly digits = digits;
  protected readonly color = colorOf;

  constructor() {
    this.view.open(false);
    effect(() => {
      const p = this.view.place(),
        g = this.view.gov(),
        w = this.view.wil(),
        title = this.tabName + ' · ' + this.view.placeName();
      untracked(() => {
        this.store.watch(p);
        this.screen.compareAddress(g === null ? null : String(g), w);
        this.menu.offer(this, [], {
          title,
          url: cmpUrl(location.origin + location.pathname, g, w),
        });
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.store.watch(null);
      this.menu.withdraw(this);
    });
  }

  protected found(p: FoundPlace): void {
    if (p.kind === 'gov') this.view.pickGov(String(p.id));
    else this.view.pickWil(String(p.id));
  }
  protected unit(id: number): void {
    this.view.openUnit(id);
    afterNextRender(
      () => {
        this.toTop();
        this.host.querySelector<HTMLElement>('.cmp-col')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  private toTop(): void {
    this.host.querySelector('.cmp-scroll')?.scrollTo({ top: 0 });
  }
  protected tab(id: PhoneTab): void {
    if (id === 'compare') this.toTop();
    else this.screen.show(id);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.screen.menu() || e.defaultPrevented) return;
    if (e.key === 'Tab') trapTab(this.host, e, 'button, select, input, [tabindex="0"]');
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (!this.view.up()) this.screen.leave('compare');
    }
  }
}
