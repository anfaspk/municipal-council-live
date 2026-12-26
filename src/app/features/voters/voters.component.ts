import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { Fullscreen } from '../../core/screen/fullscreen';
import { ScreenState } from '../../core/screen/screen.state';
import { votersQuery } from '../../domain/voters/voters-url';
import { VtSex } from '../../domain/voters/voters-view';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { LIVE_FIGURES } from '../../shared/motion/live.directive';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { keyOf } from '../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { trapTab } from '../../shared/ui/focus-trap';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { StatTab, StatTabsComponent } from '../../shared/ui/stat-tabs.component';
import { VcFocusComponent } from './vc-focus.component';
import { VcGenderComponent } from './vc-gender.component';
import { VcPlaceComponent } from './vc-place.component';
import { VcRankComponent } from './vc-rank.component';
import { VcSummaryComponent } from './vc-summary.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTabsComponent } from './vc-tabs.component';
import { VcShareComponent } from './vc-share.component';
import { vc } from './voters-strings';
import { VotersView } from './voters.view';

@Component({
  selector: 'div.vc-root',
  imports: [
    IconComponent,
    GlyphComponent,
    LangSwitchComponent,
    StatTabsComponent,
    VcTPipe,
    VcPlaceComponent,
    VcTabsComponent,
    VcSummaryComponent,
    VcRankComponent,
    VcShareComponent,
    VcGenderComponent,
    VcFocusComponent,
  ],
  providers: [
    { provide: FRAME_SCOPE, useValue: 'voters' },
    { provide: LIVE_FIGURES, useValue: false },
  ],
  host: {
    tabindex: '-1',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
    '(document:keydown)': 'onKey($event)',
  },
  templateUrl: './voters.component.html',
  styleUrls: ['./voters.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VotersComponent {
  private readonly screen = inject(ScreenState);
  protected readonly full = inject(Fullscreen);
  protected readonly view = inject(VotersView);
  protected readonly store = this.view.store;
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = vc('vcTitle');
  protected readonly logos = { moi: MOI_LOGO, moiDark: MOI_LOGO_DARK, el: LOGO, elDark: LOGO_DARK };
  protected readonly sexes: { key: VtSex; label: string }[] = [
    { key: 'all', label: 'vcAll' },
    { key: 'm', label: 'vcMen' },
    { key: 'f', label: 'vcWomen' },
  ];

  protected readonly isOpen = signal(false);

  constructor() {
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () => this.host.querySelector<HTMLElement>('.vc-hero'),
    });
    effect(() => {
      const on = this.screen.is('voters');
      untracked(() => (on ? this.open() : this.isOpen.set(false)));
    });
    effect(() => {
      const at = this.isOpen() ? this.view.at() : null;
      untracked(() => this.store.watch(at));
      if (!at) return;
      const p = this.view.place(),
        own = votersQuery(this.view.f(), p.vil);
      untracked(() => this.screen.votersAddress(p.gov === null ? null : String(p.gov), p.wil, own));
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(null));
  }

  private open(): void {
    this.isOpen.set(true);
    this.view.open();
    afterNextRender(() => this.host.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected tab(k: StatTab): void {
    this.screen.show(k);
  }

  protected close(): void {
    this.screen.leave('voters');
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('voters') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = !!target?.closest('input, select, textarea');
    if (e.key === 'Tab') return trapTab(this.host, e, 'button, input, [tabindex="0"]');
    if (keyOf(e) === 'Escape') {
      e.preventDefault();
      if (!this.view.clear()) this.close();
      return;
    }
    if (!field && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      this.full.toggle();
    }
  }
}
