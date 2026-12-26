import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { ScreenState } from '../../../core/screen/screen.state';
import { TurnoutStore } from '../../../data/turnout.store';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhoneBarComponent } from '../../../shared/ui/phone/phone-bar.component';
import { PhoneHeadComponent } from '../../../shared/ui/phone/phone-head.component';
import { type PhoneTab, phoneTabs } from '../../../shared/ui/phone/phone-tabs';
import { BUILT_TABS } from '../../screens/built-tabs';
import { CommandCenterState } from '../command-center.state';
import { DetailState } from '../detail/detail.state';
import { keepFeedScroll } from '../flow/feed-scroll';
import { FollowPref } from '../flow/follow-pref';
import { ShellSay } from '../flow/shell-say';
import { PdTPipe } from './pd-t.pipe';
import { CardsView } from './cards.view';
import { PhCardsComponent } from './ph-cards.component';
import { PhGovsComponent } from './ph-govs.component';
import { PhKeptComponent } from './ph-kept.component';
import { PhSexesComponent } from './ph-sexes.component';
import { PhThreeComponent } from './ph-three.component';
import { PhTopComponent } from './ph-top.component';
import { PhoneDashView } from './phone-dash.view';

@Component({
  selector: 'div[ccPhone]',
  imports: [
    PdTPipe,
    PhCardsComponent,
    PhGovsComponent,
    PhIconComponent,
    PhKeptComponent,
    PhoneBarComponent,
    PhoneHeadComponent,
    PhSexesComponent,
    PhThreeComponent,
    PhTopComponent,
  ],
  providers: [PhoneDashView, { provide: CardsView, useExisting: PhoneDashView }, ShellSay],
  host: { class: 'cc-dash ph-shell' },
  styleUrl: './phone-dash.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header mjPhoneHead [heading]="heading" [sub]="'pdSub' | pdT" [busy]="refresh.busy()" (refresh)="refresh.ask()" (menu)="screen.menu.set(true)"></header>
    <main class="ph-feed">
      @defer (on idle; when state.rebuilt()) {<div phKept part="since" (said)="say.say($event)"></div>} @error {}
      <div phTop></div>
      @if (follow.place()) {@defer (on immediate) {<div phKept part="follow"></div>} @placeholder {<div class="ph-card ph-hold"></div>} @error {}}
      <section phCards></section>
      <section phGovs (pick)="detail.open({ gov: $event })"></section>
      <section phSexes></section>
      <section phThree></section>
    </main>
    <nav mjPhoneBar on="dashboard" [items]="tabs" (go)="go($event)"></nav>
    @if (say.toast(); as m) {<div class="ph-toast" role="status"><svg mjPhIcon="bell"></svg><span><b>{{ m.title }}</b>@if (m.sub) {<small>{{ m.sub }}</small>}</span></div>}
    <div class="mj-sr" aria-live="polite">{{ say.line() }}</div>`,
})
export class PhoneShellComponent {
  protected readonly detail = inject(DetailState);
  protected readonly state = inject(CommandCenterState);
  protected readonly screen = inject(ScreenState);
  protected readonly follow = inject(FollowPref);
  protected readonly say = inject(ShellSay);
  protected readonly refresh = inject(TurnoutStore).refresh;
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly tabs = phoneTabs(BUILT_TABS);

  constructor() {
    keepFeedScroll(() => this.screen.is('stats'));
  }

  protected go(tab: PhoneTab): void {
    if (tab !== 'dashboard') this.screen.show(tab);
    else scrollTo(0, 0);
  }
}
