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
import { t } from '../../../core/i18n/i18n';
import { Photos } from '../../../core/photo/photos.service';
import { DrawFocus } from '../../../core/screen/draw-focus';
import { ScreenState } from '../../../core/screen/screen.state';
import { WinnersStore } from '../../../data/winners.store';
import { listSep } from '../../../domain/locale';
import type { WCand, WWil } from '../../../domain/winners/winners';
import { FRAME_SCOPE } from '../../../shared/motion/frame-loop.service';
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
import { warmWinners } from '../winners-warm';
import { WinnersMemo } from '../winners-memo';
import { WinnersTies } from '../winners-ties';
import { titled, winnersKey } from '../winners.model';
import { WinnersView } from '../winners.view';
import { WfIconComponent } from './wf-icon.component';
import { WfResultsComponent } from './wf-results.component';
import { shareWinner } from './wf-share';
import { wf } from './wf-strings';
import { WfTPipe } from './wf-t.pipe';
import { WfWinnerComponent } from './wf-winner.component';
import { firstAnnounced, nextSeek, wilUrl } from './winners-flow.model';

const TOAST_MS = 3000;

@Component({
  selector: 'div[winnersPhone]',
  imports: [
    PhIconComponent,
    PhoneBarComponent,
    PhoneHeadComponent,
    PickComponent,
    SkinComponent,
    WfIconComponent,
    WfResultsComponent,
    WfTPipe,
    WfWinnerComponent,
  ],
  providers: [WinnersView, { provide: FRAME_SCOPE, useValue: 'winners' }],
  host: {
    class: 'wf wf-app',
    role: 'dialog',
    'aria-modal': 'true',
    'data-scroller': '',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
    '(document:keydown)': 'onKey($event)',
  },
  styleUrl: './winners-phone.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i>@if (isOpen()) {
    @let w = wil();
    <div class="wf-scroll">
      <header mjPhoneHead [heading]="heading" [sub]="tabName" [canRefresh]="false" (menu)="screen.menu.set(true)"></header>
      <main class="wf-col">
        <div class="wf-first">
          <div class="wf-picks">
            <div mjPick icon="pin" [label]="'wnGovLabel' | wfT" [options]="govs()" [value]="gov() ?? ''" (valueChange)="pickGov($event)"></div>
            <div mjPick icon="town" [label]="'wnWilayat' | wfT" [options]="wilOptions()" [value]="'' + (w?.id ?? '')" (valueChange)="pickWil(+$event)"></div>
          </div>
          <section class="wf-panel" tabindex="-1" [attr.aria-label]="w ? title(w) : label" [attr.aria-busy]="busy()">
            @if (view.load() === 'wait') {
              <div class="wf-msg"><svg wfIcon="box"></svg><h2>{{ 'wnWait' | wfT }}</h2><p>{{ 'wnWaitLead' | wfT }}</p></div>
            } @else if (view.load() === 'failed') {
              <div class="wf-msg"><svg wfIcon="warn"></svg><h2>{{ 'wnFailed' | wfT }}</h2><p>{{ 'wnFailedLead' | wfT }}</p><button type="button" class="wf-retry" (click)="store.retry()">{{ 'wnRetry' | wfT }}</button></div>
            } @else if (busy() || !w) {
              <div class="wf-msg" role="status"><p>{{ (busy() ? 'wnLoading' : 'wnEmpty') | wfT }}</p></div>
            } @else {
              <header class="wf-ph"><svg class="wf-laurel" viewBox="0 0 24 60" aria-hidden="true"><path [attr.d]="laurel"/></svg><h2 class="wf-name"><span class="wf-name-n">{{ w.name }}</span>&ngsp;— {{ 'wfElected' | wfT }}</h2><svg class="wf-laurel end" viewBox="0 0 24 60" aria-hidden="true"><path [attr.d]="laurel"/></svg></header>
              <p class="wf-state">@if (w.seats) {<span>{{ 'wfSeats' | wfT: { n: w.seats } }}</span>}@if (w.published) {<b class="wf-pub"><svg wfIcon="check"></svg>{{ 'wfPub' | wfT }}</b>} @else {<b class="wf-pub not">{{ 'wnPendingShort' | wfT }}</b>}</p>
              @if (ties.wils().has(w.id)) {<p class="wf-tied"><span class="wf-tie"><i aria-hidden="true"></i>{{ 'wnTie' | wfT }}</span><button type="button" class="wf-draw" (click)="openDraw(w.id)">{{ 'wnDrawGo' | wfT }}<svg mjPhIcon="go"></svg></button></p>}
              @if (w.published) {
                <div class="wf-cards" [class.one]="w.winners.length === 1">@for (c of w.winners; track c.id; let i = $index) {<article wfWinner [cand]="c" [first]="i === 0" (shared)="share(w, c)"></article>}</div>
              } @else {<div class="wf-msg wait"><svg wfIcon="medal"></svg><p>{{ 'wnPendingLead' | wfT }}</p></div>}
            }
          </section>
        </div>
        @if (view.load() === 'ready' && !busy()) {<section wfResults [wils]="wils()" [cur]="w?.id ?? null" [ties]="ties.wils()" [tally]="view.tally()" [stamp]="view.stamp() ?? ''" [stale]="view.stale()" (choose)="toPanel($event)"></section>}
      </main>
    </div>
    <nav mjPhoneBar on="winners" [items]="tabs" (go)="tab($event)"></nav>
    @if (toast()) {<p class="wf-toast" role="status">{{ toast() }}</p>}
    <div class="mj-sr" aria-live="polite" aria-atomic="true">{{ say() }}</div>
  }`,
})
export class WinnersPhoneComponent {
  protected readonly view = inject(WinnersView);
  protected readonly screen = inject(ScreenState);
  protected readonly store = inject(WinnersStore);
  private readonly menu = inject(MenuLines);
  private readonly memo = inject(WinnersMemo);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = wf('wfLabel');
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabName = ph('phTab-winners');
  protected readonly tabs = phoneTabs(BUILT_TABS);
  protected readonly laurel =
    'M19 58C8 48 4 34 8 14M10 50c-6 0-9-3-10-8 6 0 9 3 10 8zM7 38c-6-1-8-5-8-9 6 1 8 4 8 9zM6 27C1 25 0 21 1 17c5 2 6 6 5 10zM8 16C5 12 5 8 7 4c3 4 4 8 1 12zM11 48c1-6 5-8 9-9 0 6-4 9-9 9zM8 36c1-6 4-8 8-9 0 6-3 9-8 9zM7 25c1-5 4-7 8-8 0 5-3 8-8 8z';

  protected readonly isOpen = signal(false);
  protected readonly ties = new WinnersTies(this.isOpen);
  private readonly drawFocus = inject(DrawFocus);
  protected readonly gov = signal<string | null>(null);
  private readonly seek = signal<string | null>(null);
  private readonly asked = signal<number | null>(null);
  private readonly found = signal<number | null>(null);
  protected readonly toast = signal('');
  protected readonly say = signal('');

  protected readonly wils = this.view.wils;
  protected readonly wil = computed<WWil | null>(() => {
    const ws = this.gov() ? this.wils() : [];
    return ws.find((w) => w.id === this.asked()) ?? ws.find((w) => w.id === this.found()) ?? null;
  });
  protected readonly busy = computed(
    () => !this.gov() || this.view.load() === 'loading' || !!this.wil()?.unread,
  );
  protected readonly govs = computed((): PickOption[] =>
    this.view.cards().map((c) => ({ v: c.id, label: c.name })),
  );
  protected readonly wilOptions = computed((): PickOption[] =>
    this.gov() ? this.wils().map((w) => ({ v: String(w.id), label: w.name })) : [],
  );
  private opened = false;
  private toastT?: ReturnType<typeof setTimeout>;

  constructor() {
    const photos = inject(Photos);
    effect(() => {
      const on = this.screen.is('winners');
      untracked(() => (on ? this.open() : this.shut()));
    });
    effect(() => {
      const on = this.isOpen(),
        g = this.gov(),
        asked = this.asked(),
        wil = this.wil()?.id === asked ? asked : null;
      const id = on ? (g ?? this.seek()) : null;
      untracked(() => {
        this.store.watch(id === null ? null : +id, this);
        if (on) this.screen.winnersAddress(g, wil);
      });
    });
    effect(() => {
      const at = this.seek(),
        load = this.view.load(),
        done = this.view.tally().done;
      if (at === null || this.store.region() !== +at) return;
      const ids = this.view.cards().map((c) => c.id),
        next = nextSeek(ids, at, load, done > 0);
      if (next) untracked(() => (next.stop ? this.settle(next.id) : this.seek.set(next.id)));
    });
    effect(() => {
      const first = firstAnnounced(this.wils(), this.found());
      untracked(() => this.found.set(first));
    });
    effect(() => {
      const w = this.wil();
      if (this.isOpen()) untracked(() => warmWinners(photos, [w]));
    });
    effect(() => {
      const g = this.gov(),
        w = this.isOpen() ? this.wil() : null;
      const link = g && w && !w.unread ? { title: this.title(w), url: this.url(g, w) } : null;
      untracked(() => (this.isOpen() ? this.menu.offer(this, [], link) : this.menu.withdraw(this)));
    });
    this.memo.follow(
      this.isOpen,
      this.gov,
      () => this.wil()?.id ?? this.asked(),
      () => this.asked() !== null,
    );
    inject(DestroyRef).onDestroy(() => {
      this.store.watch(null, this);
      this.menu.withdraw(this);
      clearTimeout(this.toastT);
    });
  }

  private open(): void {
    const handoff = this.screen.takeHandoff(),
      link = this.opened && !handoff ? null : this.screen.takeBootWil(),
      boot = handoff ?? link?.gov ?? (this.opened ? null : this.screen.bootRegion),
      kept = handoff || link ? null : this.memo.kept(),
      ids = this.view.cards().map((c) => c.id),
      g = [kept?.gov, boot, this.gov()].find((x) => x && ids.includes(x)) ?? null;
    this.opened = true;
    this.isOpen.set(true);
    if (g !== this.gov()) this.found.set(null);
    if (g !== this.gov() || handoff || link || kept) this.asked.set(kept?.wil ?? link?.wil ?? null);
    this.gov.set(g);
    if (g) return;
    const sums = this.view.sums();
    const known = ids.find((id) => sums.get(+id)?.done);
    if (known) this.settle(known);
    else this.seek.set(ids[0] ?? null);
  }
  private shut(): void {
    if (!this.isOpen()) return;
    this.memo.clear();
    this.isOpen.set(false);
    this.seek.set(null);
  }
  private settle(id: string): void {
    this.seek.set(null);
    this.gov.set(id);
  }

  protected pickGov(id: string): void {
    if (id === this.gov()) return;
    this.asked.set(null);
    this.found.set(null);
    this.settle(id);
  }
  protected pickWil(id: number): void {
    this.asked.set(id);
    const w = this.wil();
    if (w)
      this.say.set(
        w.name + ': ' + (w.winners.map((c) => c.name).join(listSep()) || wf('wnPending')),
      );
  }
  protected toPanel(id: number): void {
    this.pickWil(id);
    afterNextRender(
      () => {
        this.toTop();
        this.host.querySelector<HTMLElement>('.wf-panel')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  private toTop(): void {
    this.host.querySelector('.wf-scroll')?.scrollTo({ top: 0 });
  }
  protected tab(id: PhoneTab): void {
    if (id === 'winners') this.toTop();
    else this.screen.show(id);
  }

  protected openDraw(id: number): void {
    const g = this.gov(),
      drawn = this.ties.wils().get(id);
    if (!g || drawn === undefined) return;
    this.drawFocus.openFromWinners(g, id, drawn);
    this.screen.show('draw');
  }

  protected title(w: WWil): string {
    return titled(w.name, wf('wnWilayat'));
  }
  private url(gov: string, w: WWil): string {
    return wilUrl(location.origin + location.pathname, gov, w.id);
  }
  protected share(w: WWil, c: WCand): void {
    const g = this.gov();
    if (g) void shareWinner(g, w, c).then((line) => line && this.flash(line));
  }
  private flash(text: string): void {
    clearTimeout(this.toastT);
    this.toast.set(text);
    this.toastT = setTimeout(() => this.toast.set(''), TOAST_MS);
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.isOpen() || this.screen.menu() || e.defaultPrevented) return;
    const on = (e.target as HTMLElement | null)?.closest?.bind(e.target);
    const a = winnersKey(
      { key: e.key, keyCode: e.keyCode, onButton: !!on?.('button'), onField: !!on?.('input, select') },
      false,
    );
    if (a?.type === 'tab') trapTab(this.host, e, 'button, select, input, [tabindex="0"]');
    else if (a?.type === 'back') {
      e.preventDefault();
      this.screen.leave('winners');
    }
  }
}
