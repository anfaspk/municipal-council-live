import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../../shared/ui/brand';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { DigitsPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { TvTPipe as TPipe } from '../../../shared/ui/tv-t.pipe';
import { FRAME_SCOPE, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { GlideDirective } from '../../../shared/motion/glide.directive';
import { Roll } from '../motion/roll';
import { TvRollDirective } from '../motion/tv-roll.directive';
import { NO_RISES, TvSlide } from '../tv-slide.model';
import { TvCountryMapComponent } from './tv-country-map.component';
import { TvCurveComponent } from './tv-curve.component';
import { TvGenderComponent } from './tv-gender.component';
import { TvRegionColumnsComponent } from './tv-region-columns.component';
import { TvRegionShapeComponent } from './tv-region-shape.component';
import { TvSlideState } from './tv-slide-state';
import { TvStatsComponent } from './tv-stats.component';
import { TvWilayatTableComponent } from './tv-wilayat-table.component';
import { TurnoutStore } from '../../../data/turnout.store';
import { InterimStore } from '../../../data/interim.store';
import { timeLeft } from '../../../domain/interim/interim';
import { IconComponent } from '../../../shared/ui/icon.component';
import { InterimTabKey, TvInterimTab } from '../tv-interim-tab';
import { TvInterimComponent } from './tv-interim.component';
import { TvInterimWilsComponent } from './tv-interim-wils.component';

@Component({
  selector: 'div[appTvSlide]',
  imports: [
    CountUpDirective,
    PctPipe,
    TPipe,
    TvStatsComponent,
    TvGenderComponent,
    TvCurveComponent,
    TvWilayatTableComponent,
    TvCountryMapComponent,
    TvRegionShapeComponent,
    TvRegionColumnsComponent,
    TvInterimComponent,
    TvInterimWilsComponent,
    IconComponent,
    DigitsPipe,
    GlideDirective,
    TvRollDirective,
  ],
  providers: [CountUpGroup, TvSlideState],
  host: {
    class: 'tv-sl',
    '[class]': 'slide().band',
    '[class.spot]': 'state.spot() >= 0',
    '[class.tv-pick]': 'inter() && !!gov()',
    '[style.--sp]': 'settled() ? "0s" : slide().split + "s"',
    '[style.--rg]': 'rg()',
    '[class.tv-own]': '!!rg()',
    '[class.tv-nat]': '!rg()',
  },
  templateUrl: './tv-slide.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvSlideComponent {
  readonly slide = input.required<TvSlide>();
  readonly settled = input(false);

  protected readonly state = inject(TvSlideState);
  private readonly counters = inject(CountUpGroup);
  protected readonly staleAt = inject(TurnoutStore).staleAt;
  private readonly interim = inject(InterimStore);
  protected readonly phase = this.interim.phase;
  protected readonly fromAt = this.interim.fromAt;
  protected readonly inter = computed(() => this.phase() === 'open');
  protected readonly left = computed(() => {
    const l = this.interim.left();
    return l === null ? null : timeLeft(l);
  });
  protected readonly tab = inject(TvInterimTab).tab;
  protected readonly nat = computed(() => {
    const s = this.slide();
    return s.kind === 'nat' ? s : null;
  });
  protected readonly gov = computed(() => {
    const s = this.slide();
    return s.kind === 'gov' ? s : null;
  });
  protected readonly rg = computed(() => {
    const s = this.slide();
    return s.kind === 'gov' ? 'var(--gov-vivid-' + s.key + ')' : null;
  });
  private readonly first = linkedSignal({
    source: () => this.slide().uid,
    computation: () => untracked(this.gov)?.wilayat[0]?.id ?? null,
  });
  protected readonly featured = computed(() => this.state.lit() ?? this.first());
  protected readonly logo = LOGO;
  protected readonly logoDark = LOGO_DARK;
  protected readonly moi = MOI_LOGO;
  protected readonly moiDark = MOI_LOGO_DARK;

  constructor() {
    this.state.order = () => this.gov()?.wilayat ?? [];
    this.state.rises = () => (this.counters.live ? (this.gov()?.rises ?? NO_RISES) : NO_RISES);
    const frames = inject(FrameLoop),
      scope = inject(FRAME_SCOPE);
    this.counters.roller = (el) => new Roll(el, frames, scope, el.hasAttribute('data-beside'));
    effect(() => {
      const id = this.featured();
      if (id !== null && this.inter()) untracked(() => this.interim.want(id));
    });
  }

  protected choose(tab: InterimTabKey): void {
    this.tab.set(tab);
  }
  countUp(group: 'show' | 'table' | 'labels'): void {
    this.counters.play(group);
  }
  live(on: boolean): void {
    this.counters.live = on;
  }
  spotlight(id: number | null): void {
    this.state.lit.set(id);
  }
  lit(): number | null {
    return this.state.lit();
  }
}
