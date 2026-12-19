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
import { FLOW_READY } from '../../core/screen/layout.model';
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
import { VotersComponent } from '../voters/voters.component';
import { CommandCenterState } from '../command-center/command-center.state';
import { DetailState } from '../command-center/detail/detail.state';
import { FlowShellComponent } from '../command-center/flow/flow-shell.component';
import { CountWallComponent } from '../count-wall/count-wall.component';
import { DrawFlowComponent } from '../count-wall/draw/flow/draw-flow.component';
import { CountFlowComponent } from '../count-wall/flow/count-flow.component';
import { DrawComponent } from '../count-wall/draw/draw.component';
import { TvFlowComponent } from '../tv/flow/tv-flow.component';
import { TvComponent } from '../tv/tv.component';
import { WinnersFlowComponent } from '../winners/flow/winners-flow.component';
import { WinnersComponent } from '../winners/winners.component';
import { FitDirective } from './fit.directive';
import { RecoverDirective } from './recover.directive';
import { ScreenActivity } from './screen-activity';
import { dirOf, lang } from '../../domain/locale';

@Component({
  selector: 'app-screens',
  imports: [
    TPipe,
    CommandCenterComponent,
    FlowShellComponent,
    TvComponent,
    TvFlowComponent,
    CountWallComponent,
    CountFlowComponent,
    WinnersComponent,
    WinnersFlowComponent,
    DrawComponent,
    DrawFlowComponent,
    CompareComponent,
    VotersComponent,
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
    '[class.cc-paged]': '!!detail.at() && !detail.beside()',
    '[class.cc-beside]': '!!detail.at() && detail.beside()',
    '[attr.data-theme]': 'look()',
    '[attr.dir]': 'pageDir()',
    '[attr.lang]': 'pageLang()',
  },
  template: `@for (k of langKey(); track k.l) {@if (screen.built() && stats()) {@if (flowShell()) {@defer (on immediate) {<div ccFlow></div>} @error {<i hidden [mjRecover]="'dashboard'"></i>}} @else {@defer (on immediate) {<app-command-center class="cc-dash" />} @error {<i hidden [mjRecover]="'dashboard'"></i>}}}
    @if (!stats()) {@if (waiting()) {<p class="mj-connecting" role="status">{{ 'connecting' | t }}</p>}} @else if (tvFlow()) {@defer (when screen.is('tv')) {<div tvFlow role="dialog" aria-modal="true" [attr.aria-label]="'tv' | t"></div>} @error {<i hidden [mjRecover]="'tv'"></i>}} @else {@defer (when screen.is('tv')) {<div class="mj-tv" role="dialog" aria-modal="true" [attr.aria-label]="'tv' | t"></div>} @error {<i hidden [mjRecover]="'tv'"></i>}}
    @if (wallFlow()) {@defer (when screen.is('wall')) {<div countFlow></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'wall'"></i>}} @else {@defer (when screen.is('wall')) {<div class="ct-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'wall'"></i>}}
    @if (winnersFlow()) {@defer (when screen.is('winners')) {<div winnersFlow [theme]="winnersTheme.look()" (themeToggle)="winnersTheme.toggle()"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'winners'"></i>}} @else {@defer (when screen.is('winners')) {<div class="wn-root" [theme]="winnersTheme.look()" (themeToggle)="winnersTheme.toggle()" role="dialog" aria-modal="true" [attr.aria-label]="'winners' | t"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'winners'"></i>}}
    @if (drawFlow()) {@defer (when screen.is('draw')) {<div drawFlow></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'draw'"></i>}} @else {@defer (when screen.is('draw')) {<div class="cxd-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'draw'"></i>}}
    @defer (when screen.is('compare')) {<div class="cmp-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'compare'"></i>}
    @defer (when screen.is('voters')) {<div class="vc-root"></div>} @loading {<div class="cc-cover" aria-hidden="true"></div>} @error {<i hidden [mjRecover]="'voters'"></i>}}`,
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
  protected readonly look = computed(() => {
    const on = this.screen.screen();
    if (['dashboard', 'compare', 'voters'].includes(on)) return this.state.theme();
    if (on === 'tv') return this.tvTheme.look();
    return on === 'winners' ? this.winnersTheme.look() : 'night';
  });
  private readonly viewport = inject(ViewportState);
  protected readonly stats = inject(TurnoutStore).ready;
  protected readonly flowShell = computed(
    () => FLOW_READY.has('dashboard') && this.viewport.dashForm() === 'flow',
  );
  protected readonly tvFlow = computed(
    () => FLOW_READY.has('tv') && this.viewport.formFor('tv') === 'flow',
  );
  protected readonly wallFlow = computed(
    () => FLOW_READY.has('wall') && this.viewport.formFor('wall') === 'flow',
  );
  protected readonly drawFlow = computed(
    () => FLOW_READY.has('draw') && this.viewport.formFor('draw') === 'flow',
  );
  protected readonly winnersFlow = computed(
    () => FLOW_READY.has('winners') && this.viewport.formFor('winners') === 'flow',
  );
  protected readonly waiting = computed(
    () => this.screen.is('tv') || (this.screen.is('dashboard') && !this.flowShell()),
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
    effect(() => wake.want(!this.screen.is('dashboard')));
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
