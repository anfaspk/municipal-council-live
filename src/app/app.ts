import {
  afterNextRender,
  ChangeDetectionStrategy,
  computed,
  Component,
  DOCUMENT,
  effect,
  inject,
  Injector,
  ViewEncapsulation,
} from '@angular/core';
import { API_BASE } from './core/api/api-base';
import { endpoints } from './core/api/endpoints';
import { ServerClock } from './core/clock/server-clock.service';
import { forgetDown, watchDown } from './core/screen/error-page';
import { FLOW_READY } from './core/screen/layout.model';
import { InstallOffer } from './core/screen/install';
import { ScreenState } from './core/screen/screen.state';
import { ViewportState } from './core/screen/viewport.state';
import { TurnoutStore } from './data/turnout.store';
import { CountdownComponent } from './features/countdown/countdown.component';
import { PhoneSkeletonComponent } from './features/command-center/phone/phone-skeleton.component';
import { AutoToastComponent } from './features/screens/auto-toast.component';
import { RecoverDirective } from './features/screens/recover.directive';
import { prefetchScreens } from './features/screens/screen-chunks';
import { ScreensComponent } from './features/screens/screens.component';
import { IconSpriteComponent } from './shared/ui/icon.component';
import { TPipe } from './shared/ui/t.pipe';
import { asLang, dirOf, lang } from './domain/locale';

const AHEAD_SPREAD = 60 * 1000;

@Component({
  selector: 'app-root',
  imports: [
    ScreensComponent,
    CountdownComponent,
    PhoneSkeletonComponent,
    AutoToastComponent,
    IconSpriteComponent,
    RecoverDirective,
    TPipe,
  ],
  template: `<div class="mj-icons"></div>
    @switch (clock.phase()) {
      @case ('loading') {
        @if (clock.connecting()) {
          @for (k of langKey(); track k.l) {
            <p class="mj-connecting" role="status" [attr.dir]="pageDir()">{{ 'connecting' | t }}</p>
          }
        }
      }
      @case ('before') {
        @if (statsPage()) {
          <app-screens />
        } @else {
          @for (k of langKey(); track k.l) {
            @defer (on immediate) {
              <app-countdown />
            } @error {
              <i hidden [mjRecover]="'dashboard'"></i>
            }
          }
        }
      }
      @case ('live') {
        @if (stats.ready() || clock.counting() || statsPage()) {
          <app-screens />
          @for (k of langKey(); track k.l) {
            @defer (when !!screen.auto()) {
              <div mjAutoToast [attr.dir]="pageDir()" [attr.lang]="pageLang()"></div>
            }
          }
        }
      }
    }
    @if (skeleton()) {
      @for (k of langKey(); track k.l) {
        <div phSkel></div>
      }
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly pageDir = computed(() => dirOf());
  protected readonly pageLang = computed(() => lang());
  protected readonly langKey = computed(() => [{ l: lang() }]);
  readonly clock = inject(ServerClock);
  readonly stats = inject(TurnoutStore);

  protected readonly viewport = inject(ViewportState);
  protected readonly screen = inject(ScreenState);
  protected readonly statsPage = computed(
    () => this.screen.is('voters') || this.screen.is('compare'),
  );
  protected readonly skeleton = computed(() => {
    if (this.viewport.dashForm() !== 'flow') return false;
    const phase = this.clock.phase();
    if (phase === 'loading') return !this.clock.connecting();
    if (phase !== 'live' || this.stats.ready()) return false;
    return (
      ['dashboard', 'stats'].includes(this.screen.screen()) ||
      !(this.clock.counting() || this.statsPage())
    );
  });

  constructor() {
    inject(InstallOffer);
    if (typeof ngDevMode !== 'undefined' && ngDevMode) {
      const injector = inject(Injector),
        ready = import('./core/i18n/live-switch');
      (window as unknown as { mjSetLang?: (l: string) => void }).mjSetLang = (l) =>
        void ready.then((m) => m.liveSwitch(injector, asLang(l) ?? 'ar'));
    }
    effect(() => {
      if (this.viewport.form() === 'flow' && FLOW_READY.has(this.screen.screen()))
        this.stats.release(this);
      else this.stats.needRegions(this, 'all');
    });
    effect(() => {
      const on = this.screen.heading(),
        countOnly = this.clock.counting() && on !== 'dashboard' && on !== 'tv' && on !== 'stats';
      const hold = countOnly && this.stats.ready();
      if ((this.clock.phase() === 'live' && !hold) || this.stats.warm()) this.stats.start();
      else this.stats.stop();
    });
    effect((onCleanup) => {
      if (this.stats.ready()) return forgetDown();
      if (this.clock.counting() && !['dashboard', 'tv', 'stats'].includes(this.screen.screen()))
        return;
      if (this.statsPage()) return;
      if (this.clock.phase() === 'live')
        onCleanup(watchDown(API_BASE + '/' + endpoints.statsOverall.path));
    });
    const doc = inject(DOCUMENT);
    afterNextRender(() =>
      setTimeout(() => {
        const flow = this.viewport.dashForm() === 'flow';
        if (flow && !this.clock.counting()) return;
        prefetchScreens(doc, flow ? 'wallPhone' : null, this.viewport.saveData());
      }),
    );
    let ahead = false;
    effect((onCleanup) => {
      if (ahead || !this.clock.closed() || this.clock.counting()) return;
      if (this.viewport.dashForm() !== 'flow') return;
      const timer = setTimeout(() => {
        ahead = true;
        prefetchScreens(doc, 'wallPhone', this.viewport.saveData());
      }, Math.random() * AHEAD_SPREAD);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
