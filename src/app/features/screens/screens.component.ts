import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import type { Screen } from '../../core/screen/screen-prefs';
import { SCREEN_FRAME, ScreenState } from '../../core/screen/screen.state';
import { TvTheme, WinnersTheme } from '../../core/screen/tv-theme';
import { ViewportState } from '../../core/screen/viewport.state';
import { browserWakeHost, WakeKeeper } from '../../core/screen/wake-lock';
import { TurnoutStore } from '../../data/turnout.store';
import { BootFlag } from '../../shared/motion/boot';
import { FrameLoop } from '../../shared/motion/frame-loop.service';
import { MagneticDirective, SpotlightDirective } from '../../shared/motion/pointer.directive';
import { TPipe } from '../../shared/ui/t.pipe';
import { CommandCenterComponent } from '../command-center/command-center.component';
import { CompareComponent } from '../compare/compare.component';
import { ComparePhoneComponent } from '../compare/phone/compare-phone.component';
import { VotersPhoneComponent } from '../voters/phone/voters-phone.component';
import { VotersComponent } from '../voters/voters.component';
import { CommandCenterState } from '../command-center/command-center.state';
import { DetailState } from '../command-center/detail/detail.state';
import { InterimPhoneComponent } from '../interim/interim-phone.component';
import { PhoneShellComponent } from '../command-center/phone/phone-shell.component';
import { StatsRouteComponent } from '../command-center/stats/stats-route.component';
import { StatsShellComponent } from '../command-center/stats/stats-shell.component';
import { CountWallComponent } from '../count-wall/count-wall.component';
import { DrawFlowComponent } from '../count-wall/draw/flow/draw-flow.component';
import { CountPhoneComponent } from '../count-wall/flow/count-phone.component';
import { DrawComponent } from '../count-wall/draw/draw.component';
import { TvFlowComponent } from '../tv/flow/tv-flow.component';
import { TvComponent } from '../tv/tv.component';
import { WinnersPhoneComponent } from '../winners/flow/winners-phone.component';
import { WinnersComponent } from '../winners/winners.component';
import { FitDirective } from './fit.directive';
import { PhoneMenuComponent } from './phone-menu.component';
import { RecoverDirective } from './recover.directive';
import { ScreenActivity } from './screen-activity';
import { dirOf, lang } from '../../domain/locale';

@Component({
  selector: 'app-screens',
  imports: [
    TPipe,
    CommandCenterComponent,
    PhoneShellComponent,
    StatsRouteComponent,
    StatsShellComponent,
    TvComponent,
    TvFlowComponent,
    CountWallComponent,
    CountPhoneComponent,
    WinnersComponent,
    WinnersPhoneComponent,
    DrawComponent,
    DrawFlowComponent,
    CompareComponent,
    ComparePhoneComponent,
    VotersComponent,
    VotersPhoneComponent,
    InterimPhoneComponent,
    PhoneMenuComponent,
    RecoverDirective,
  ],
  hostDirectives: [FitDirective, SpotlightDirective, MagneticDirective],
  providers: [
    CommandCenterState,
    DetailState,
    ScreenActivity,
    { provide: SCREEN_FRAME, useFactory: () => inject(ElementRef).nativeElement },
  ],
  host: {
    class: 'mj-root mj-cc',
    '[class.cc-drill]': 'state.drilled()',
    '[class.cc-paged]': '!!detail.at() && !detail.beside() && !phoneShell()',
    '[class.cc-beside]': '!!detail.at() && detail.beside()',
    '[attr.data-theme]': 'look()',
    '[attr.data-skin]': 'viewport.skin()',
    '[attr.dir]': 'pageDir()',
    '[attr.lang]': 'pageLang()',
  },
  template: `@for (k of langKey(); track k.l) {@if (screen.built() && stats()) {@if (phoneShell()) {@defer (on immediate) {<div ccPhone></div>} @error {<i hidden [mjRecover]="'dashboard'"></i>}} @else {@defer (on immediate) {<app-command-center class="cc-dash" />} @error {<i hidden [mjRecover]="'dashboard'"></i>}}}
    @if (!stats()) {@if (waiting()) {<p class="mj-connecting" role="status">{{ 'connecting' | t }}</p>}} @else if (tvFlow()) {@defer (when screen.is('tv')) {<div tvFlow role="dialog" aria-modal="true" [attr.aria-label]="'tv' | t"></div>} @error {<i hidden [mjRecover]="'tv'"></i>}} @else {@defer (when screen.is('tv')) {<div class="mj-tv" role="dialog" aria-modal="true" [attr.aria-label]="'tv' | t"></div>} @error {<i hidden [mjRecover]="'tv'"></i>}}
    @if (wallFlow()) {@defer (when screen.is('wall')) {<div countPhone></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'wall'"></i>}} @else {@defer (when screen.is('wall')) {<div class="ct-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'wall'"></i>}}
    @if (winnersFlow()) {@defer (when screen.is('winners')) {<div winnersPhone></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'winners'"></i>}} @else {@defer (when screen.is('winners')) {<div class="wn-root" [theme]="winnersTheme.look()" (themeToggle)="winnersTheme.toggle()" role="dialog" aria-modal="true" [attr.aria-label]="'winners' | t"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'winners'"></i>}}
    @if (drawFlow()) {@defer (when screen.is('draw')) {<div drawFlow></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'draw'"></i>}} @else {@defer (when screen.is('draw')) {<div class="cxd-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'draw'"></i>}}
    @if (comparePhone()) {@if (screen.is('compare')) {@defer (on immediate) {<div comparePhone></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'compare'"></i>}}} @else {@defer (when screen.is('compare')) {<div class="cmp-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'compare'"></i>}}
    @if (votersPhone()) {@if (screen.is('voters')) {@defer (on immediate) {<div votersPhone></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'voters'"></i>}}} @else {@defer (when screen.is('voters')) {<div class="vc-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'voters'"></i>}}
    @if (phoneStats()) {@defer (on immediate) {<div psShell></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'stats'"></i>}}
    @if (screen.is('interim')) {@defer (on immediate) {<div interimPhone></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'interim'"></i>}}
    @if (viewport.form() === 'flow') {@defer (when screen.menu()) {<div phoneMenu></div>} @error {}}}
    @if (phoneShell()) {@defer (on immediate) {<i psRoute hidden></i>} @error {}}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreensComponent {
  protected readonly pageDir = computed(() => dirOf());
  protected readonly pageLang = computed(() => lang());
  protected readonly langKey = computed(() => [{ l: lang() }]);
  readonly frames = inject(ScreenActivity).frames;
  protected readonly screen = inject(ScreenState);
  protected readonly state = inject(CommandCenterState);
  protected readonly detail = inject(DetailState);
  private readonly tvTheme = inject(TvTheme);
  protected readonly winnersTheme = inject(WinnersTheme);
  protected readonly viewport = inject(ViewportState);
  protected readonly look = computed(() => {
    const on = this.screen.screen();
    if (on !== 'tv' && this.viewport.form() === 'flow') return 'daylight';
    if (['dashboard', 'compare', 'voters'].includes(on)) return this.state.theme();
    if (on === 'tv') return this.tvTheme.look();
    return on === 'winners' ? this.winnersTheme.look() : 'night';
  });
  protected readonly stats = inject(TurnoutStore).ready;
  protected readonly phoneShell = computed(() => this.viewport.dashForm() === 'flow');
  private readonly flow = (s: Screen) => computed(() => this.viewport.formFor(s) === 'flow');
  protected readonly phoneStats = computed(() => this.screen.is('stats') && this.stats());
  protected readonly tvFlow = this.flow('tv');
  protected readonly wallFlow = this.flow('wall');
  protected readonly drawFlow = this.flow('draw');
  protected readonly winnersFlow = this.flow('winners');
  protected readonly comparePhone = this.flow('compare');
  protected readonly votersPhone = this.flow('voters');
  protected readonly waiting = computed(
    () => this.screen.is('tv') || (this.screen.is('dashboard') && !this.phoneShell()),
  );

  constructor() {
    const bootFlag = inject(BootFlag);
    effect(() => {
      if (!this.screen.is('dashboard')) bootFlag.first = false;
    });
    let gateT: ReturnType<typeof setTimeout> | undefined;
    const waiting: (() => void)[] = [];
    const busy = () =>
      !!document.querySelector('dialog[open]') ||
      !!document.activeElement?.closest('input, select, textarea');
    const tryGo = () => {
      gateT = undefined;
      if (this.viewport.form() === 'flow' && busy()) gateT = setTimeout(tryGo, 1000);
      else waiting.splice(0).forEach((go) => go());
    };
    this.screen.autoGate = (go) => {
      waiting.push(go);
      if (gateT === undefined) tryGo();
    };
    const wake = new WakeKeeper(browserWakeHost());
    effect(() => wake.want(!['dashboard', 'stats', 'interim'].includes(this.screen.screen())));
    inject(DestroyRef).onDestroy(() => {
      wake.dispose();
      clearTimeout(gateT);
      waiting.length = 0;
      this.screen.autoGate = (go) => go();
    });
    const doc = inject(DOCUMENT),
      frame: HTMLElement = inject(ElementRef).nativeElement,
      frames = inject(FrameLoop),
      meta = doc.querySelector('meta[name="theme-color"]');
    effect(() => {
      void this.look();
      let color = '';
      frames.once({
        read: () => (color = getComputedStyle(frame).getPropertyValue('--canvas-0').trim()),
        write: () => color && meta?.setAttribute('content', color),
      });
    });
  }
}
