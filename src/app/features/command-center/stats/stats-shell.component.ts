import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { NavHistory } from '../../../core/screen/nav-history';
import { ScreenState } from '../../../core/screen/screen.state';
import { FRAME_SCOPE } from '../../../shared/motion/frame-loop.service';
import { PhoneBarComponent } from '../../../shared/ui/phone/phone-bar.component';
import { type PhoneTab, phoneTabs } from '../../../shared/ui/phone/phone-tabs';
import { TurnoutCardComponent } from '../../../shared/ui/phone/turnout-card.component';
import { afterBack } from '../../../shared/ui/sheet/after-back';
import { BUILT_TABS } from '../../screens/built-tabs';
import { DetailState } from '../detail/detail.state';
import { CardsView } from '../phone/cards.view';
import { PhCardsComponent } from '../phone/ph-cards.component';
import { PsChartComponent } from './ps-chart.component';
import { PsRegionalComponent } from './ps-regional.component';
import { PsTPipe } from './ps-t.pipe';
import { PsTopComponent } from './ps-top.component';
import { PsVillageComponent } from './ps-village.component';
import { PsVillagesComponent } from './ps-villages.component';
import { StatsHold } from './stats-hold';
import { StatsMemo } from './stats-memo';
import { StatsView } from './stats.view';

@Component({
  selector: 'div[psShell]',
  imports: [
    PhCardsComponent,
    PhoneBarComponent,
    PsChartComponent,
    PsRegionalComponent,
    PsTopComponent,
    PsTPipe,
    PsVillageComponent,
    PsVillagesComponent,
    TurnoutCardComponent,
  ],
  providers: [
    StatsHold,
    StatsView,
    { provide: CardsView, useExisting: StatsView },
    { provide: FRAME_SCOPE, useValue: 'stats' },
  ],
  host: { class: 'ps on', '(document:keydown.escape)': 'escape($event)' },
  styleUrl: './stats.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let level = view.level(); @let vil = level === 'vil';
    <div psTop></div>
    <main class="ps-feed" [class.vil]="vil" tabindex="-1" [attr.aria-label]="view.title() || ('psAllGovs' | psT)">
      <section mjTurnout [fig]="level === 'nat' ? 'nat' : 'place'" [label]="view.title() || ('psTurnout' | psT)" [figs]="view.figs()" [pair]="view.pair()" [note]="view.stale()" [stale]="!!view.stale()"></section>
      <section phCards [heading]="'psPop' | psT" [line]="(vil ? 'psPopVil' : 'psPopD') | psT"></section>
      @if (vil) {<div psVillage></div>} @else {
        <section psChart kind="hours"></section>
        <section psChart kind="ages"></section>
        @if (level !== 'wil') {<section psChart kind="towers"></section>}
        <section psRegional (pick)="down($event)"></section>}
    </main>
    @if (!vil) {<nav mjPhoneBar on="stats" [items]="tabs" (go)="go($event)"></nav>}
    @if (level === 'wil') {@defer (when view.vils()) {<div psVillages (pick)="fromSheet($event)"></div>} @error {}}`,
})
export class StatsShellComponent {
  protected readonly view = inject(StatsView);
  private readonly detail = inject(DetailState);
  private readonly screen = inject(ScreenState);
  private readonly nav = inject(NavHistory);
  protected readonly tabs = phoneTabs(BUILT_TABS);

  constructor() {
    const injector = inject(Injector),
      host: HTMLElement = inject(ElementRef).nativeElement,
      level = computed(() => this.view.level());
    let same = inject(StatsMemo).remade();
    effect(() => {
      level();
      if (same) return void (same = false);
      untracked(() =>
        afterNextRender(
          () => {
            scrollTo(0, 0);
            if (!document.querySelector('dialog[open]'))
              host.querySelector<HTMLElement>('.ps-feed')?.focus({ preventScroll: true });
          },
          { injector },
        ),
      );
    });
    effect(() => {
      if (level() !== 'wil') this.view.vils.set(false);
    });
  }

  protected down(id: number): void {
    const at = this.view.at();
    if (!at) this.detail.open({ gov: String(id) });
    else if (at.wil === undefined) this.detail.open({ gov: at.gov, wil: id });
    else this.detail.open({ gov: at.gov, wil: at.wil, vil: id });
  }
  protected fromSheet(id: number): void {
    afterBack(() => this.down(id));
    this.view.vils.set(false);
  }
  protected go(tab: PhoneTab): void {
    if (tab !== 'stats') this.screen.show(tab);
    else scrollTo(0, 0);
  }
  protected escape(e: Event): void {
    const at = this.detail.at();
    if (e.defaultPrevented || !at || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (at.wil === undefined && this.nav.top === 'detail') history.back();
    else this.detail.up();
  }
}
