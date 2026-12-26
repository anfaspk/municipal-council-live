import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../core/clock/server-clock.service';
import { Fullscreen } from '../../core/screen/fullscreen';
import { InstallOffer } from '../../core/screen/install';
import type { Screen } from '../../core/screen/screen-prefs';
import { ScreenState } from '../../core/screen/screen.state';
import { CountStore } from '../../data/count.store';
import { TickerStore } from '../../data/ticker.store';
import { govTied } from '../../domain/count/count';
import { name } from '../../domain/format';
import { REGIONS, regionName, regionWils } from '../../domain/places/places';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { PhIconComponent } from '../../shared/ui/phone/ph-icon.component';
import { ph } from '../../shared/ui/phone/ph-strings';
import { PhTPipe } from '../../shared/ui/phone/ph-t.pipe';
import { PickComponent, type PickOption } from '../../shared/ui/phone/pick.component';
import { SkinComponent } from '../../shared/ui/phone/skin.component';
import { shareLink, type Shared } from '../../shared/ui/share';
import { afterBack } from '../../shared/ui/sheet/after-back';
import { SheetComponent } from '../../shared/ui/sheet/sheet.component';
import { FlTPipe } from '../command-center/flow/fl-t.pipe';
import { fl } from '../command-center/flow/flow-strings';
import { FollowPref } from '../command-center/flow/follow-pref';
import { tickTime, tickWords } from '../command-center/ticker/tick-words';
import { type MenuLine, MenuLines } from './menu-lines';

const NONE = '';

@Component({
  selector: 'div[phoneMenu]',
  imports: [
    FlTPipe,
    LangSwitchComponent,
    PhIconComponent,
    PhTPipe,
    PickComponent,
    SheetComponent,
    SkinComponent,
  ],
  styleUrl: './phone-menu.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<i mjSkin hidden></i><dialog mjSheet [label]="'flMenu' | flT" [open]="screen.menu()" (openChange)="toggled($event)"><div class="mj-pmenu">
    <h2 class="mj-pmenu-h">{{ 'flMenu' | flT }}</h2>
    @for (l of own.lines(); track l.id) {<button type="button" class="mj-pmenu-r" [attr.data-line]="l.id" (click)="run(l)"><svg [mjPhIcon]="l.icon"></svg><span class="mj-pmenu-l">{{ l.label }}@if (l.sub) {<small>{{ l.sub }}</small>}</span></button>}
    <button mjLang="mj-pmenu-l" class="mj-pmenu-r"><svg mjPhIcon="globe"></svg></button>
    @if (full.offered()) {<button type="button" class="mj-pmenu-r" (click)="full.toggle()"><svg [mjPhIcon]="full.on() ? 'unfull' : 'full'"></svg><span class="mj-pmenu-l">{{ (full.on() ? 'fullOff' : 'flFull') | flT }}</span></button>}
    @switch (install.hint()) {
      @case ('prompt') {<button type="button" class="mj-pmenu-r" (click)="install.ask()"><svg mjPhIcon="install"></svg><span class="mj-pmenu-l">{{ 'flInstall' | flT }}</span></button>}
      @case ('ios') {<p class="mj-pmenu-r"><svg mjPhIcon="install"></svg><span class="mj-pmenu-l">{{ 'flInstall' | flT }}<small>{{ 'flInstallIos' | flT }}</small></span></p>}
    }
    <button type="button" class="mj-pmenu-r" (click)="share()"><svg mjPhIcon="share"></svg><span class="mj-pmenu-l">{{ 'flSharePage' | flT }}<small role="status">{{ said() }}</small></span></button>
    <div class="mj-pmenu-r col"><svg mjPhIcon="star"></svg><span class="mj-pmenu-l">{{ 'flFollowL' | flT }}</span>
      <div class="mj-pmenu-picks"><div mjPick icon="pin" [label]="'phFollowGov' | phT" [options]="govs" [value]="gov()" (valueChange)="follow($event, null)"></div>
        @if (gov(); as g) {<div mjPick icon="town" [label]="'flPickWil' | flT" [options]="wils()" [value]="wil()" (valueChange)="follow(g, $event)"></div>}</div></div>
    @if (!ownUpdates()) {<button type="button" class="mj-pmenu-r" [attr.aria-expanded]="updates()" (click)="updates.set(!updates())"><svg mjPhIcon="bell"></svg><span class="mj-pmenu-l">{{ 'phUpdates' | phT }}</span><svg class="mj-pmenu-v" [class.up]="updates()" mjPhIcon="down"></svg></button>
    @if (updates()) {<ul class="mj-pmenu-lines">@for (l of lines(); track l.tick) {<li><time>{{ l.time }}</time><span>@for (p of l.parts; track $index) {@if (p.bold) {<b>{{ p.text }}</b>} @else {{{ p.text }}}}</span></li>} @empty {<li>{{ 'phUpdatesNone' | phT }}</li>}</ul>}}
    <button type="button" class="mj-pmenu-r" (click)="go('tv')"><svg mjPhIcon="tv"></svg><span class="mj-pmenu-l">{{ 'phTv' | phT }}<small>{{ 'flTvD' | flT }}</small></span></button>
    @if (tie()) {<button type="button" class="mj-pmenu-r" (click)="go('draw')"><svg mjPhIcon="ballot"></svg><span class="mj-pmenu-l">{{ 'phDraw' | phT }}<small>{{ 'phDrawD' | phT }}</small></span></button>}
  </div></dialog>`,
})
export class PhoneMenuComponent {
  protected readonly screen = inject(ScreenState);
  protected readonly full = inject(Fullscreen);
  protected readonly install = inject(InstallOffer);
  protected readonly own = inject(MenuLines);
  protected readonly ownUpdates = computed(() => this.own.lines().some((l) => l.id === 'updates'));
  private readonly pref = inject(FollowPref);
  private readonly ticker = inject(TickerStore);
  private readonly count = inject(CountStore);
  private readonly counting = inject(ServerClock).counting;

  protected readonly said = signal('');
  protected readonly updates = signal(false);
  protected readonly lines = computed(() =>
    this.ticker.ticks().map((tick) => ({ tick, time: tickTime(tick), parts: tickWords(tick) })),
  );
  protected readonly tie = computed(() => this.counting() && this.count.govs.some(govTied));

  protected readonly govs: PickOption[] = [
    { v: NONE, label: ph('phFollowNone') },
    ...REGIONS.map((r) => ({ v: String(r.id), label: regionName(r.id) })),
  ];
  protected readonly gov = computed(() => this.pref.place()?.gov ?? NONE);
  protected readonly wil = computed(() => String(this.pref.place()?.wil ?? NONE));
  protected readonly wils = computed<PickOption[]>(() => [
    { v: NONE, label: ph('phFollowAll') },
    ...regionWils(Number(this.gov())).map((w) => ({ v: String(w.id), label: name(w) })),
  ]);

  protected toggled(open: boolean): void {
    this.screen.menu.set(open);
    if (open) return;
    this.said.set('');
    this.updates.set(false);
  }
  protected follow(gov: string, wil: string | null): void {
    const now = this.pref.place(),
      next = gov ? { gov, wil: wil ? Number(wil) : null } : now;
    if (next && (!gov || !this.pref.is(next))) this.pref.toggle(next);
  }
  protected go(to: Screen): void {
    this.screen.menu.set(false);
    this.screen.show(to);
  }
  protected run(line: MenuLine): void {
    afterBack(line.go);
    this.screen.menu.set(false);
  }
  protected async share(): Promise<void> {
    const own = this.own.link();
    const at = new URL(location.href);
    at.searchParams.delete('form');
    const how: Shared = await shareLink({
      title: own?.title ?? document.title,
      text: own?.title ?? fl('flSub'),
      url: own?.url ?? at.href,
    });
    this.said.set(how === 'copied' ? fl('flShared') : how === 'shown' ? (own?.url ?? at.href) : '');
  }
}
