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
import { FlowSkeletonComponent } from './features/command-center/flow/flow-skeleton.component';
import { AutoToastComponent } from './features/screens/auto-toast.component';
import { RecoverDirective } from './features/screens/recover.directive';
import { prefetchScreens } from './features/screens/screen-chunks';
import { ScreensComponent } from './features/screens/screens.component';
import { IconSpriteComponent } from './shared/ui/icon.component';
import { TPipe } from './shared/ui/t.pipe';
import { asLang, dirOf, lang } from './domain/locale';

@Component({
  selector: 'app-root',
  imports: [
    ScreensComponent,
    CountdownComponent,
    FlowSkeletonComponent,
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
        <div flSkel></div>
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
  protected readonly skeleton = computed(
    () =>
      this.viewport.dashForm() === 'flow' &&
      this.screen.is('dashboard') &&
      (this.clock.phase() === 'loading'
        ? !this.clock.connecting()
        : this.clock.phase() === 'live' && !this.stats.ready()),
  );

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
        countOnly = this.clock.counting() && on !== 'dashboard' && on !== 'tv';
      const hold = countOnly && this.stats.ready();
      if ((this.clock.phase() === 'live' && !hold) || this.stats.warm()) this.stats.start();
      else this.stats.stop();
    });
    effect((onCleanup) => {
      if (this.stats.ready()) return forgetDown();
      if (this.clock.counting() && !this.screen.is('dashboard') && !this.screen.is('tv')) return;
      if (this.statsPage()) return;
      if (this.clock.phase() === 'live')
        onCleanup(watchDown(API_BASE + '/' + endpoints.statsOverall.path));
    });
    const doc = inject(DOCUMENT);
    afterNextRender(() =>
      setTimeout(() =>
        prefetchScreens(
          doc,
          this.viewport.dashForm() === 'flow'
            ? this.clock.counting()
              ? this.viewport.formFor('wall') === 'flow'
                ? 'wallFlow'
                : 'wall'
              : this.viewport.formFor('tv') === 'flow'
                ? 'tvFlow'
                : 'tv'
            : null,
          this.viewport.saveData(),
        ),
      ),
    );
  }
}
