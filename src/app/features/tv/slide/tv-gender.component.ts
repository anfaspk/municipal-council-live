import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { CountUpDirective } from '../../../shared/motion/count-up.directive';
import { PctPipe } from '../../../shared/ui/format.pipes';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { TvTPipe as TPipe } from '../../../shared/ui/tv-t.pipe';
import { TvBarDirective } from '../motion/tv-bar.directive';
import { TvRollDirective } from '../motion/tv-roll.directive';
import { Gender } from '../tv-slide.model';

@Component({
  selector: 'div[appTvGender]',
  imports: [CountUpDirective, GlyphComponent, PctPipe, TPipe, TvBarDirective, TvRollDirective],
  template: `
    @let g = gender();
    <div class="tv-ch"><span class="mj-micro">{{ 'gender' | t }} · {{ 'gpVoted' | t }}</span></div>
    <div class="tv-gv">
      <div class="gm">
        <span class="glyph m"><span mjGlyph="m"></span></span>
        <div><div class="gn"><b class="mj-num" data-beside [mjCountUp]="g.votedM" [countDuration]="1800" countGroup="show"></b><span>{{ 'male' | t }}</span></div><span [tvRoll]="(g.turnoutM | pct) + ' ' + ('turnoutWord' | t)"></span></div>
      </div>
      <div class="gf">
        <div><div class="gn"><b class="mj-num" data-beside [mjCountUp]="g.votedF" [countDuration]="1800" countGroup="show"></b><span>{{ 'female' | t }}</span></div><span [tvRoll]="(g.turnoutF | pct) + ' ' + ('turnoutWord' | t)"></span></div>
        <span class="glyph f"><span mjGlyph="f"></span></span>
      </div>
    </div>
    <div class="tv-gbar"><i class="m" [style.--w]="g.widthM" [tvBar]="g.widthM"></i><i class="f" [style.--w]="g.widthF" [tvBar]="g.widthF"></i></div>
    <div class="tv-gl"><span [tvRoll]="g.shareM | pct"></span><span [tvRoll]="g.shareF | pct"></span></div>
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvGenderComponent {
  readonly gender = input.required<Gender>();
}
