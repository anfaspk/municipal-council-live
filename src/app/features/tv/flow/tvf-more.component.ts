import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../data/turnout.store';
import { pct } from '../../../domain/format';
import { EasePathDirective } from '../../../shared/motion/ease-path.directive';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { FmtPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import type { Gender } from '../tv-slide.model';
import { hoursSpark } from './tv-flow.model';
import { TvfTPipe } from './tvf-t.pipe';

@Component({
  selector: 'div[tvfMore]',
  imports: [FmtPipe, PctPipe, EasePathDirective, GlyphComponent, LiveTextDirective, TvfTPipe],
  host: { class: 'tvf-gm' },
  template: `@let g = gender();
    <p class="tvf-micro">{{ 'tvfGender' | tvfT }}</p>
    <div class="tvf-gnd">
      <div class="tvf-gs m"><span mjGlyph="m"></span><div><span>{{ 'male' | tvfT }}</span><b [mjLive]="g.votedM | fmt"></b><small [mjLive]="'tvfTurnoutOf' | tvfT: { p: pc(g.turnoutM) }"></small></div></div>
      <div class="tvf-gs f"><span mjGlyph="f"></span><div><span>{{ 'female' | tvfT }}</span><b [mjLive]="g.votedF | fmt"></b><small [mjLive]="'tvfTurnoutOf' | tvfT: { p: pc(g.turnoutF) }"></small></div></div>
    </div>
    <div class="tvf-gbar" [class.none]="g.shareM === null" [style.--m]="(g.shareM ?? 0) / 100"><i class="m"></i><i class="f"></i></div>
    <p class="tvf-gl"><span [mjLive]="'tvfShareOf' | tvfT: { p: pc(g.shareM) }"></span><span [mjLive]="g.shareF | pct"></span></p>
    @if (hours() && spark(); as s) {
      <div class="tvf-hrs"><p class="tvf-micro gap">{{ 'tvfHours' | tvfT }}</p>
      <div class="tvf-spark" dir="ltr"><svg viewBox="0 0 340 64" preserveAspectRatio="none" aria-hidden="true"><path class="area" [dtD]="s.area"/><path class="ln" [dtD]="s.d"/></svg><p><span>{{ s.from }}</span><span>{{ 'tvfNow' | tvfT }}</span></p></div></div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvfMoreComponent {
  private readonly stats = inject(TurnoutStore);
  readonly gender = input.required<Gender>();
  readonly hours = input(false);
  protected readonly spark = computed(() => hoursSpark(this.stats.national().hours));
  protected readonly pc = (x: number | null) => (x === null ? '—' : pct(x));
}
