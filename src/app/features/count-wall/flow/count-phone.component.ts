import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { FRAME_SCOPE } from '../../../shared/motion/frame-loop.service';
import { SwipeDirective } from '../../../shared/motion/swipe.directive';
import { PhoneBarComponent } from '../../../shared/ui/phone/phone-bar.component';
import { PhoneHeadComponent } from '../../../shared/ui/phone/phone-head.component';
import { type PhoneTab, phoneTabs } from '../../../shared/ui/phone/phone-tabs';
import { SkinComponent } from '../../../shared/ui/phone/skin.component';
import { TurnoutCardComponent } from '../../../shared/ui/phone/turnout-card.component';
import { afterBack } from '../../../shared/ui/sheet/after-back';
import { SheetComponent } from '../../../shared/ui/sheet/sheet.component';
import { BUILT_TABS } from '../../screens/built-tabs';
import { type MenuLine, MenuLines } from '../../screens/menu-lines';
import { CfListComponent } from './cf-list.component';
import { CfPhoneSheetComponent } from './cf-phone-sheet.component';
import { CfPlaceComponent } from './cf-place.component';
import { CountScreen } from './cf-screen';
import { CfStoryComponent } from './cf-story.component';
import { cf } from './cf-strings';
import { CfTPipe } from './cf-t.pipe';
import { CountView } from './count.view';
import { CountPhoneView, type PhoneSheet, SHEET_TITLE } from './phone.view';

const SHEETS: readonly { id: PhoneSheet; icon: MenuLine['icon'] }[] = [
  { id: 'map', icon: 'map' },
  { id: 'tour', icon: 'play' },
  { id: 'updates', icon: 'bell' },
];

@Component({
  selector: 'div[countPhone]',
  imports: [
    CfListComponent,
    CfPhoneSheetComponent,
    CfPlaceComponent,
    CfStoryComponent,
    CfTPipe,
    PhoneBarComponent,
    PhoneHeadComponent,
    SheetComponent,
    SkinComponent,
    SwipeDirective,
    TurnoutCardComponent,
  ],
  providers: [CountView, CountPhoneView, { provide: FRAME_SCOPE, useValue: 'wall' }],
  host: {
    class: 'cf cf-app',
    role: 'dialog',
    'aria-modal': 'true',
    'data-scroller': '',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
    '[class.still]': 'still()',
    '(document:keydown)': 'onKey($event)',
  },
  styleUrl: './count-phone.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i>@if (isOpen()) {
    @let p = place();
    @let here = crumbs().here;
    <div class="cf-scroll" mjSwipe="x" (swipeNext)="sibling(1)" (swipePrev)="sibling(-1)" (holdStart)="walk.hold(true)" (holdEnd)="walk.hold(false)">
      @if (walk.on()) {<header cfStory [walk]="walk" [here]="here || ('cfOman' | cfT)"></header>} @else {
        <header mjPhoneHead [heading]="heading" [sub]="here || ('cfTitle' | cfT)" [canBack]="p.k !== 'nat'" [canRefresh]="false" (back)="up()" (menu)="screen.menu.set(true)"></header>}
      <main class="cf-col" tabindex="-1" [attr.data-level]="p.k" [attr.aria-label]="here || ('cfOman' | cfT)">
        @if (!counting()) {<p class="cf-empty" role="status"><b>{{ (unknown() ? 'connecting' : 'cxdBefore') | cfT }}</b></p>}
        @else if (!view.ready()) {<p class="cf-empty" aria-busy="true">{{ 'cxdLoadingC' | cfT }}</p>}
        @else {
          @let c = list.card();
          <section mjTurnout [label]="'cfCounted' | cfT" [fig]="c.fig" [figs]="c.figs" [say]="c.say" [bar]="true" [live]="view.staleAt() ? '' : ('cfLive' | cfT)" [note]="stamp()" [stale]="!!view.staleAt()">@if (p.k !== 'wil') {<p class="cf-done" foot>{{ list.progress() }}</p>}</section>
          @if (p.k === 'wil') {<section cfPlace (draw)="toDraw()"></section>} @else {<section cfList (pick)="down($event)"></section>}
        }
      </main>
    </div>
    <nav mjPhoneBar on="wall" [items]="tabs" (go)="tab($event)"></nav>
    <dialog mjSheet [label]="sheetLabel()" [open]="!!sheet()" (closed)="sheet.set(null)">@defer (when sheet()) {@if (sheet(); as k) {<div cfPhoneSheet [kind]="k" [lines]="lines()" [sec]="secs()" [secsList]="secsList" [still]="still()" [osStill]="osStill()" (secChange)="setSecs($event)" (stillChange)="setStill($event)" (start)="fromSheet('play')" (gov)="fromSheet($event)" (wil)="fromSheet($event)"></div>}} @error {<p class="cf-wait">{{ 'cxdLoadingC' | cfT }}</p>}</dialog>
    <div class="mj-sr" aria-live="polite" aria-atomic="true">{{ say() }}</div>
  }`,
})
export class CountPhoneComponent extends CountScreen {
  protected readonly head = '.cf-col';
  protected readonly list = inject(CountPhoneView);
  private readonly menu = inject(MenuLines);
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabs = phoneTabs(BUILT_TABS);
  protected readonly sheet = signal<PhoneSheet | null>(null);
  protected readonly sheetLabel = computed(() => cf(SHEET_TITLE[this.sheet() ?? 'updates']));
  protected readonly stamp = computed(() => {
    const at = this.view.staleAt();
    return at ? cf('figuresAt', { t: at }) : cf('cfUpdated', { t: this.view.stamp() });
  });

  constructor() {
    super();
    const lines = SHEETS.map(({ id, icon }): MenuLine => ({
      id,
      icon,
      label: cf(SHEET_TITLE[id]),
      go: () => this.isOpen() && this.sheet.set(id),
    }));
    effect(() => {
      const on = this.isOpen(),
        w = on ? this.view.wil() : null,
        read = this.counting() && this.view.ready();
      const p = this.place(),
        base = location.origin + location.pathname + '?screen=counting&',
        link = {
          title: cf('cfTitle') + ' · ' + (this.crumbs().here || cf('cfOman')),
          url: base + (w ? 'wil=' + w.id : 'region=' + (p.k === 'nat' ? 'all' : p.gid)),
        };
      untracked(() =>
        on ? this.menu.offer(this, read ? lines : [], link) : this.menu.withdraw(this),
      );
    });
    inject(DestroyRef).onDestroy(() => this.menu.withdraw(this));
  }

  protected reset(): void {
    this.sheet.set(null);
  }
  protected covered(): boolean {
    return !!this.sheet() || this.screen.menu();
  }
  protected down(id: string): void {
    if (this.place().k === 'nat') this.toGov(id);
    else this.toWil(+id);
  }
  protected fromSheet(to: string | number): void {
    afterBack(() => {
      if (!this.isOpen()) return;
      if (to === 'play') this.play();
      else if (typeof to === 'number') this.pickWil(to);
      else this.toGov(to);
    });
    this.sheet.set(null);
  }
  protected tab(id: PhoneTab): void {
    if (id === 'wall') this.toTop();
    else this.screen.show(id);
  }
}
