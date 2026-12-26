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
import { TurnoutStore } from '../../../data/turnout.store';
import { name, stampStr } from '../../../domain/format';
import { regionName, REGIONS, regionWils } from '../../../domain/places/places';
import { stampOf } from '../../../domain/stats/stamp';
import { votersQuery } from '../../../domain/voters/voters-url';
import { FRAME_SCOPE } from '../../../shared/motion/frame-loop.service';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { trapTab } from '../../../shared/ui/focus-trap';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { ph } from '../../../shared/ui/phone/ph-strings';
import { PhoneBarComponent } from '../../../shared/ui/phone/phone-bar.component';
import { PhoneHeadComponent } from '../../../shared/ui/phone/phone-head.component';
import { type PhoneTab, phoneTabs } from '../../../shared/ui/phone/phone-tabs';
import { PickComponent, type PickOption } from '../../../shared/ui/phone/pick.component';
import { SkinComponent } from '../../../shared/ui/phone/skin.component';
import { BUILT_TABS } from '../../screens/built-tabs';
import { MenuLines } from '../../screens/menu-lines';
import { VcFocusComponent } from '../vc-focus.component';
import { VcGenderComponent } from '../vc-gender.component';
import { VcShareComponent } from '../vc-share.component';
import { VcSummaryComponent } from '../vc-summary.component';
import { VcTPipe } from '../vc-t.pipe';
import { VcTabsComponent } from '../vc-tabs.component';
import { focusOf } from '../voters.model';
import { vc } from '../voters-strings';
import { VotersView } from '../voters.view';
import { VcGroupsComponent } from './vc-groups.component';
import { VcTotalsComponent } from './vc-totals.component';
import { langOf, villagesByName, votersUrl } from './voters-phone.model';

const ALL = '';

@Component({
  selector: 'div[votersPhone]',
  imports: [
    PhIconComponent,
    PhoneBarComponent,
    PhoneHeadComponent,
    PickComponent,
    SkinComponent,
    VcFocusComponent,
    VcGenderComponent,
    VcGroupsComponent,
    VcShareComponent,
    VcSummaryComponent,
    VcTabsComponent,
    VcTotalsComponent,
    VcTPipe,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'voters' }],
  host: {
    class: 'vc-root vc-app on',
    role: 'dialog',
    'aria-modal': 'true',
    'data-scroller': '',
    '[attr.aria-label]': 'label',
    '(document:keydown)': 'onKey($event)',
  },
  styleUrls: ['../voters.scss', './voters-phone.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i>
    <div class="vc-scroll">
      <header mjPhoneHead [heading]="heading" [sub]="tabName" [busy]="store.refresh.busy()" (refresh)="store.refresh.ask()" (menu)="screen.menu.set(true)"></header>
      <main class="vc-col" tabindex="-1" [attr.aria-label]="view.placeName() || label">
        <div class="vc-picks" [class.two]="view.place().gov !== null">
          <div mjPick icon="map" [label]="'vcGovPick' | vcT" [options]="govs" [value]="'' + (view.place().gov ?? '')" (valueChange)="pickGov($event)"></div>
          @if (view.place().gov !== null) {<div mjPick icon="town" [label]="'vcWilPick' | vcT" [options]="wils()" [value]="'' + (view.place().wil ?? '')" (valueChange)="pickWil($event)"></div>}
          @if (view.place().wil !== null) {<div mjPick icon="pin" [label]="'vcVilPick' | vcT" [options]="vils()" [value]="'' + (view.place().vil ?? '')" (valueChange)="pickVil($event)"></div>}
        </div>
        @switch (store.load()) {
          @case ('wait') {<section class="vc-box vc-none" role="status"><b>{{ 'vcWaitT' | vcT }}</b><p>{{ 'vcWaitP' | vcT }}</p>@if (view.startsAt(); as at) {<p>{{ 'vcWaitAt' | vcT: { t: at } }}</p>}</section>}
          @case ('failed') {<section class="vc-box vc-none" role="alert"><b>{{ 'vcFailed' | vcT }}</b><button type="button" class="vc-again" (click)="store.retry()">{{ 'vcRetry' | vcT }}</button></section>}
          @case ('ready') {
            @if (view.data(); as d) {
              <p class="vc-line"><svg [mjPhIcon]="view.place().gov === null ? 'globe' : 'pin'"></svg><b [attr.lang]="langOf(view.placeName())">{{ view.placeName() }}</b>
                @if (store.stale() && store.updatedAt(); as at) {<span class="old" role="status"><svg mjPhIcon="clock"></svg>{{ 'vcStale' | vcT: { t: at } }}</span>} @else if (stamp(); as at) {<span><svg mjPhIcon="clock"></svg>{{ 'vcLastVote' | vcT: { t: at } }}</span>}</p>
              <section vcTotals [name]="view.placeName()" [oman]="view.place().gov === null" [village]="view.place().vil !== null" [total]="d.total" [registered]="registered()"></section>
              <div vcTabs [by]="view.f().by" [work]="view.work()" [edu]="view.edu()" (pick)="view.setTab($event)"></div>
              <div id="vc-panel" class="vc-stack" role="tabpanel" [attr.aria-labelledby]="'vc-tab-' + view.f().by">
                @if (view.empty()) {<section class="vc-box vc-none" role="status"><b>{{ 'vcNoVotes' | vcT }}</b></section>} @else if (view.cat(); as c) {
                  <section class="vc-box" vcGroups [cat]="c" [list]="view.f().by" [sex]="view.f().sex" [lit]="view.lit()" (sexChange)="view.setSex($event)" (pick)="pick($event)"></section>
                  @if (view.everyone(); as all) {
                    @if (focus(); as g) {<section vcFocus [data]="d" [list]="view.f().by" [cat]="all" [group]="g"></section>}
                    <section vcShare [cat]="all" [lit]="view.lit()" [focus]="focus()?.type?.id ?? null" (pick)="pick($event)"></section>
                    <section vcGender [cat]="all" [lit]="view.lit()" (pick)="pick($event)"></section>
                    <section vcSummary [data]="d" [cat]="all" [total]="false"></section>
                  }
                }
              </div>
            }
          }
          @default {<section class="vc-box vc-none" aria-busy="true"><p role="status">{{ 'vcLoading' | vcT }}</p></section>}
        }
      </main>
    </div>
    <nav mjPhoneBar on="voters" [items]="tabs" (go)="tab($event)"></nav>
    <p class="mj-sr" aria-live="polite">{{ view.say() }}</p>`,
})
export class VotersPhoneComponent {
  protected readonly view = inject(VotersView);
  protected readonly store = this.view.store;
  protected readonly screen = inject(ScreenState);
  private readonly stats = inject(TurnoutStore);
  private readonly menu = inject(MenuLines);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly langOf = langOf;
  protected readonly label = vc('vcTitle');
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabName = ph('phTab-voters');
  protected readonly tabs = phoneTabs(BUILT_TABS);
  protected readonly govs: readonly PickOption[] = [
    { v: ALL, label: vc('vcOman') },
    ...REGIONS.map((r) => ({ v: String(r.id), label: regionName(r.id) })),
  ];
  protected readonly wils = computed((): PickOption[] => {
    const g = this.view.place().gov;
    return [
      { v: ALL, label: vc('vcAllWils') },
      ...(g === null ? [] : regionWils(g)).map((w) => ({ v: String(w.id), label: name(w) })),
    ];
  });
  protected readonly vils = computed((): PickOption[] => {
    const { wil, vil } = this.view.place(),
      list = wil === null ? [] : villagesByName(this.store.villages(wil));
    return [
      { v: ALL, label: vc('vcAllVils') },
      ...(vil !== null && !list.some((v) => v.id === vil)
        ? [{ v: String(vil), label: this.view.placeName() || '…' }]
        : []),
      ...list.map((v) => ({ v: String(v.id), label: name(v) })),
    ];
  });
  protected readonly focus = computed(() => {
    const all = this.view.everyone();
    return all && focusOf(all, this.view.lit());
  });
  protected readonly stamp = computed(() => {
    const s = stampOf(this.view.data()?.lastVote);
    return s && stampStr(s);
  });
  protected readonly registered = computed(() => {
    const { gov, wil, vil } = this.view.place();
    if (vil !== null && wil !== null)
      return this.store.villages(wil).find((v) => v.id === vil)?.reg ?? null;
    if (wil !== null) return this.store.registered(wil);
    if (!this.stats.ready()) return null;
    const n = this.stats.national();
    if (gov !== null) return this.stats.govs().find((g) => g.apiId === gov)?.reg ?? null;
    return n.unread.includes('registered') ? null : n.registered;
  });

  constructor() {
    this.view.open();
    effect(() => {
      const at = this.view.at();
      untracked(() => this.store.watch(at));
    });
    effect(() => {
      const { wil } = this.view.place();
      this.store.open();
      this.store.updatedAt();
      if (wil !== null) untracked(() => this.store.wantVillages(wil));
    });
    effect(() => {
      const p = this.view.place(),
        f = this.view.f(),
        place = this.view.placeName();
      untracked(() => {
        this.screen.votersAddress(
          p.gov === null ? null : String(p.gov),
          p.wil,
          votersQuery(f, p.vil),
        );
        this.menu.offer(this, [], {
          title: this.tabName + (place && ' · ' + place),
          url: votersUrl(location.origin + location.pathname, p, f),
        });
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.store.watch(null);
      this.menu.withdraw(this);
    });
  }

  protected pickGov(v: string): void {
    this.view.go({ gov: v ? +v : null, wil: null, vil: null });
  }
  protected pickWil(v: string): void {
    this.view.go({ ...this.view.place(), wil: v ? +v : null, vil: null });
  }
  protected pickVil(v: string): void {
    this.view.go({ ...this.view.place(), vil: v ? +v : null });
  }
  protected pick(id: number): void {
    this.view.pick(id);
    if (this.view.lit() === null) return;
    afterNextRender(
      () =>
        this.host.querySelector('.vc-fo')?.scrollIntoView({
          behavior: reducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        }),
      { injector: this.injector },
    );
  }
  protected tab(id: PhoneTab): void {
    if (id === 'voters') this.host.querySelector('.vc-scroll')?.scrollTo({ top: 0 });
    else this.screen.show(id);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.screen.menu() || e.defaultPrevented) return;
    if (e.key === 'Tab') trapTab(this.host, e, 'button, select, [tabindex="0"]');
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (!this.view.clear() && !this.view.up()) this.screen.leave('voters');
    }
  }
}
