import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, pct } from '../../../domain/format';
import { dirOf, lang } from '../../../domain/locale';
import { t } from '../../../core/i18n/i18n';
import { PhoneBarComponent } from '../phone/phone-bar.component';
import { PhoneHeadComponent } from '../phone/phone-head.component';
import { PhoneSegComponent } from '../phone/phone-seg.component';
import { PhoneTableComponent } from '../phone/phone-table.component';
import { PHONE_TABS, phoneTabs, type PhoneTab } from '../phone/phone-tabs';
import { PickComponent } from '../phone/pick.component';
import { ph } from '../phone/ph-strings';
import { SectionHeadComponent } from '../phone/section-head.component';
import { type StatCard, StatCardsComponent } from '../phone/stat-cards.component';
import { TurnoutCardComponent } from '../phone/turnout-card.component';
import { PHONE_KIT, PHONE_KIT_EN } from './kit-phone-data';

@Component({
  selector: 'app-root',
  imports: [
    PhoneBarComponent,
    PhoneHeadComponent,
    PhoneSegComponent,
    PhoneTableComponent,
    PickComponent,
    SectionHeadComponent,
    StatCardsComponent,
    TurnoutCardComponent,
  ],
  host: {
    class: 'mj-root mj-kit-page mj-kit-phone',
    'data-skin': 'app',
    'data-form': 'flow',
    'data-theme': 'daylight',
    '[attr.dir]': 'pageDir',
    '[attr.lang]': 'pageLang',
  },
  template: `<header mjPhoneHead [heading]="heading" [sub]="sub()" [canBack]="true" [busy]="busy()" (back)="on.set('dashboard')" (refresh)="busy.set(!busy())"></header>
    <main class="mj-kit">
      <div mjPick icon="globe" [label]="k.gov" [options]="k.govs" [value]="gov()" (valueChange)="gov.set($event)"></div>
      <section mjTurnout [label]="k.turnout" fig="kit" [figs]="nat" [bar]="true" [live]="k.live" [note]="k.note"></section>
      <section mjTurnout [label]="k.turnout" fig="kit2" [figs]="nat" [pair]="{ m: 69.85, f: 67.57 }"></section>
      <section mjTurnout [label]="k.unknown" fig="kit3" [figs]="none" [pair]="{ m: null, f: null }"></section>
      <div mjSecHead icon="chart" [heading]="k.pop" [line]="k.popLine"></div>
      <ul mjStatCards [cards]="cards()" [attr.aria-label]="k.pop"></ul>
      <ul mjStatCards [cards]="cards()" [row]="true" [attr.aria-label]="k.popLine"></ul>
      <div class="mj-kit-panel">
        <div mjSecHead icon="clock" [heading]="k.hours" [line]="k.hoursLine" [(table)]="table"></div>
        <div mjPhoneSeg [label]="k.hours" [items]="k.modes" [value]="mode()" (valueChange)="mode.set($event)"></div>
        @if (table()) {<div mjTable [caption]="k.hours" [heads]="k.heads" [rows]="rows()"></div>}
      </div>
      <div mjPhoneSeg look="pill" [label]="k.top" [items]="k.tops" [value]="top()" (valueChange)="top.set($event)"></div>
      <div mjPhoneSeg look="chips" [label]="k.filter" [items]="k.filters" [value]="filter()" (valueChange)="filter.set($event)"></div>
      <div mjPhoneSeg look="sort" [label]="k.order" [items]="k.orders" [value]="order()" (valueChange)="order.set($event)"></div>
    </main>
    <nav mjPhoneBar [items]="tabs" [on]="on()" (go)="on.set($event)"></nav>`,
  styleUrls: ['./kit.scss', './kit-phone.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitPhoneComponent {
  protected readonly pageDir = dirOf();
  protected readonly pageLang = lang();
  protected readonly k = lang() === 'en' ? PHONE_KIT_EN : PHONE_KIT;
  protected readonly heading = t('title').split(' · ')[0] ?? '';
  protected readonly tabs = phoneTabs(new Set(PHONE_TABS));
  protected readonly on = signal<PhoneTab>('stats');
  protected readonly sub = computed(() => ph('phTab-' + this.on()));
  protected readonly busy = signal(false);
  protected readonly gov = signal('all');
  protected readonly mode = signal('3d');
  protected readonly top = signal('votes');
  protected readonly filter = signal('all');
  protected readonly order = signal('official');
  protected readonly table = signal<boolean | null>(true);
  protected readonly nat = { t: 68.73, part: 496279, whole: 722058 };
  protected readonly none = { t: null, part: null, whole: null };
  protected readonly cards = signal<StatCard[]>([
    { tone: 'pop', label: this.k.cards.pop, value: 1636599, share: '', fig: 'kit.pop' },
    { tone: 'reg', label: this.k.cards.reg, value: 722058, share: pct(44.12), fig: 'kit.reg' },
    { tone: 'unr', label: this.k.cards.unr, value: 914541, share: pct(55.88), fig: 'kit.unr' },
    { tone: 'vot', label: this.k.cards.vot, value: null, share: '', fig: 'kit.vot' },
  ]);
  protected readonly rows = signal(
    [
      ['8–9', 66000, 64342],
      ['9–10', 36500, 35100],
      ['10–11', 26800, 25900],
    ].map(([h, m, f]) => ({
      id: String(h),
      name: String(h),
      cells: [fmt(Number(m)), fmt(Number(f))],
    })),
  );

  constructor() {
    document.documentElement.setAttribute('data-form', 'flow');
  }
}
