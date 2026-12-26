import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../core/clock/server-clock.service';
import { t } from '../../core/i18n/i18n';
import { ScreenState } from '../../core/screen/screen.state';
import { InterimStore } from '../../data/interim.store';
import { timeLeft } from '../../domain/interim/interim';
import { regionName, REGIONS, regionWils, wilayatName } from '../../domain/places/places';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { trapTab } from '../../shared/ui/focus-trap';
import { PhIconComponent } from '../../shared/ui/phone/ph-icon.component';
import { ph } from '../../shared/ui/phone/ph-strings';
import { PhoneBarComponent } from '../../shared/ui/phone/phone-bar.component';
import { PhoneHeadComponent } from '../../shared/ui/phone/phone-head.component';
import { type PhoneTab, phoneTabs } from '../../shared/ui/phone/phone-tabs';
import { PickComponent, type PickOption } from '../../shared/ui/phone/pick.component';
import { SkinComponent } from '../../shared/ui/phone/skin.component';
import { BUILT_TABS } from '../screens/built-tabs';
import { MenuLines } from '../screens/menu-lines';
import { ipUrl } from './interim-phone.model';
import { InterimPlace } from './interim-place';
import { IpBoardComponent } from './ip-board.component';
import { ip } from './ip-strings';
import { IpTPipe } from './ip-t.pipe';

const WORDS = { none: 'ipNone', soon: 'ipSoon', ended: 'ipEnded' } as const;

@Component({
  selector: 'div[interimPhone]',
  imports: [
    IpBoardComponent,
    IpTPipe,
    PhIconComponent,
    PhoneBarComponent,
    PhoneHeadComponent,
    PickComponent,
    SkinComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'interim' }],
  host: {
    class: 'ip on',
    role: 'dialog',
    'aria-modal': 'true',
    'data-scroller': '',
    '[attr.aria-label]': 'tabName',
    '(document:keydown)': 'onKey($event)',
  },
  styleUrl: './interim-phone.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i>
    @let st = store.stage();
    <div class="ip-scroll">
      <header mjPhoneHead [heading]="heading" [sub]="tabName" [canRefresh]="false" (menu)="screen.menu.set(true)"></header>
      <main class="ip-col" [attr.data-stage]="st">
        @if (st === 'open') {
          <div class="ip-first">
            <section class="ip-time"><svg mjPhIcon="clock"></svg>@if (left(); as l) {<p><span>{{ 'ipEnds' | ipT }}</span><b role="timer">{{ l }}</b></p>} @else {<p><b>{{ 'ipOn' | ipT }}</b></p>}@if (store.toAt(); as at) {<small>{{ 'ipUntil' | ipT: { t: at } }}</small>}</section>
            <div class="ip-picks">
              <div mjPick icon="pin" [label]="'ipGov' | ipT" [options]="govs" [value]="gov()" (valueChange)="pickGov($event)"></div>
              <div mjPick icon="town" [label]="'ipWil' | ipT" [options]="wils()" [value]="'' + wil()" (valueChange)="pickWil(+$event)"></div>
            </div>
            <p class="ip-note">{{ 'ipNote' | ipT }}</p>
          </div>
          @if (result(); as r) {<section [ipBoard]="r"></section>}
          @else if (store.failed().has(wil())) {<section class="ip-card ip-none" role="status"><b>{{ 'ipFailed' | ipT }}</b><p>{{ 'ipFailedLead' | ipT }}</p><button type="button" class="ip-retry" (click)="store.want(wil())">{{ 'ipRetry' | ipT }}</button></section>}
          @else {<section class="ip-card ip-none" aria-busy="true"><p role="status">{{ 'ipWait' | ipT }}</p></section>}
        } @else if (unknown()) {
          <section class="ip-msg"><p role="status">{{ 'connecting' | ipT }}</p></section>
        } @else {
          <section class="ip-msg">
            <span class="ip-dial"><svg mjPhIcon="clock"></svg></span>
            <h2>{{ 'ipTitle' | ipT }}</h2>
            <p>{{ words[st] | ipT }}</p>
            @if (st === 'soon') {<b class="ip-tag soon" role="timer">{{ 'ipSoonTag' | ipT: { t: left() ?? '' } }}</b>@if (store.fromAt(); as at) {<small>{{ 'ipSoonAt' | ipT: { t: at } }}</small>}}
            @else {<b class="ip-tag">{{ (st === 'none' ? 'ipNoneTag' : 'ipEndedTag') | ipT }}</b>}
          </section>
        }
      </main>
    </div>
    <nav mjPhoneBar on="interim" [items]="tabs" (go)="tab($event)"></nav>
    <div class="mj-sr" aria-live="polite" aria-atomic="true">{{ say() }}</div>`,
})
export class InterimPhoneComponent {
  protected readonly store = inject(InterimStore);
  protected readonly screen = inject(ScreenState);
  private readonly clock = inject(ServerClock);
  protected readonly unknown = this.clock.unknown;
  private readonly place = inject(InterimPlace);
  private readonly menu = inject(MenuLines);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabName = ph('phTab-interim');
  protected readonly tabs = phoneTabs(BUILT_TABS);
  protected readonly words = WORDS;
  protected readonly govs: readonly PickOption[] = REGIONS.map((r) => ({
    v: String(r.id),
    label: regionName(r.id),
  }));

  protected readonly gov = computed(() => this.place.gov() ?? this.govs[0]?.v ?? '');
  protected readonly wils = computed((): PickOption[] =>
    regionWils(+this.gov()).map((w) => ({ v: String(w.id), label: wilayatName(w.id) })),
  );
  protected readonly wil = computed(() => {
    const asked = String(this.place.wil());
    return +(this.wils().find((w) => w.v === asked) ?? this.wils()[0])!.v;
  });
  protected readonly result = computed(() => this.store.results().get(this.wil()) ?? null);
  protected readonly left = computed(() => {
    const ms = this.store.left();
    return ms === null ? null : timeLeft(ms);
  });
  protected readonly say = computed(() => {
    const st = this.store.stage();
    return st === 'open' ? ip('ipOn') : ip(WORDS[st]);
  });

  constructor() {
    this.store.watch(this, true);
    effect(() => {
      const id = this.wil(),
        open = this.store.stage() === 'open';
      this.clock.interimFrom();
      if (open && !this.result()) untracked(() => this.store.want(id));
    });
    effect(() => {
      const gov = this.place.gov(),
        wil = this.place.wil();
      untracked(() => this.screen.interimAddress(gov, wil));
    });
    effect(() => {
      const wil = this.wil(),
        url = ipUrl(location.origin + location.pathname, this.gov(), wil),
        link =
          this.store.stage() === 'open'
            ? { title: this.tabName + ' · ' + wilayatName(wil), url }
            : null;
      untracked(() => this.menu.offer(this, [], link));
    });
    inject(DestroyRef).onDestroy(() => {
      this.store.watch(this, false);
      this.menu.withdraw(this);
    });
  }

  protected pickGov(id: string): void {
    this.place.gov.set(id);
    this.place.wil.set(null);
  }
  protected pickWil(id: number): void {
    this.place.gov.set(this.gov());
    this.place.wil.set(id);
  }
  protected tab(id: PhoneTab): void {
    if (id === 'interim') this.host.querySelector('.ip-scroll')?.scrollTo({ top: 0 });
    else this.screen.show(id);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.screen.menu() || e.defaultPrevented) return;
    if (e.key === 'Tab') trapTab(this.host, e);
    else if (e.key === 'Escape') {
      e.preventDefault();
      this.screen.leave('interim');
    }
  }
}
