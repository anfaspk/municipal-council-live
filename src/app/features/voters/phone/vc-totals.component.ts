import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../domain/format';
import type { VtCount } from '../../../domain/voters/voters';
import { LiveKDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { VcTPipe } from '../vc-t.pipe';
import { vc } from '../voters-strings';
import { langOf, totalsOf } from './voters-phone.model';

@Component({
  selector: 'section[vcTotals]',
  imports: [GlyphComponent, LiveKDirective, LiveTextDirective, PhIconComponent, VcTPipe],
  host: { class: 'vc-tot', '[attr.aria-label]': 'name()' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="vc-tot-bg" aria-hidden="true"><defs><pattern id="vc-tot-star" width="56" height="56" patternUnits="userSpaceOnUse"><path d="M28 6l6.4 6.4h9.2v9.2L50 28l-6.4 6.4v9.2h-9.2L28 50l-6.4-6.4h-9.2v-9.2L6 28l6.4-6.4v-9.2h9.2zM0 28h6M50 28h6M28 0v6M28 50v6"/></pattern></defs><rect width="100%" height="100%" fill="url(#vc-tot-star)"/></svg>
    @let s = figs();
    <h2 class="vc-tot-h"><svg [mjPhIcon]="oman() ? 'globe' : 'pin'"></svg><span [attr.lang]="langOf(name())">{{ name() }}</span></h2>
    <div class="vc-tot-main">
      <p><span><svg mjPhIcon="ballot"></svg>{{ 'vcTotal' | vcT }}</span><b data-fig="vc.total" [mjLive]="s.voted" liveIntro></b></p>
      <p class="end"><span>{{ 'vcTurnout' | vcT }}</span><b data-fig="vc.turnout" [mjLive]="s.turnout" liveIntro></b><small [mjLive]="'vcOfReg' | vcT: { n: s.registered }"></small></p>
    </div>
    <p class="vc-tot-not"><svg mjPhIcon="unreg"></svg>{{ 'notVoted' | vcT }} <b data-fig="vc.not" [mjLive]="s.not" liveIntro></b><em [mjLive]="s.notShare" liveIntro></em></p>
    <div class="vc-tot-sx">@for (x of sides(); track x.key) {<div [class]="x.key"><p><span class="vc-tot-g"><span [mjGlyph]="x.key"></span></span>{{ x.label | vcT }}<b [attr.data-fig]="'vc.share.' + x.key" [mjLive]="x.side.share" liveIntro></b></p><small [attr.data-fig]="'vc.' + x.key" [mjLive]="x.votes" liveIntro></small><i aria-hidden="true" [mjLiveK]="x.side.k" liveIntro></i></div>}</div>`,
})
export class VcTotalsComponent {
  readonly name = input.required<string>();
  protected readonly langOf = langOf;
  readonly oman = input(false);
  readonly village = input(false);
  readonly total = input.required<VtCount>();
  readonly registered = input.required<number | null>();
  protected readonly figs = computed(() => totalsOf(this.total(), this.registered()));
  protected readonly sides = computed(() =>
    (['m', 'f'] as const).map((key) => {
      const side = this.figs()[key];
      return {
        key,
        side,
        label: key === 'm' ? 'vcMen' : 'vcWomen',
        votes: side.n === null ? '—' : vc('vcShrVotes', { n: fmt(side.n) }),
      };
    }),
  );
}
