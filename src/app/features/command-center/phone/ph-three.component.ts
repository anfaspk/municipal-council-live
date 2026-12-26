import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { GlideDirective } from '../../../shared/motion/glide.directive';
import {
  LiveArcDirective,
  LiveKDirective,
  LiveTextDirective,
} from '../../../shared/motion/live.directive';
import { PhoneSegComponent, type PhoneSegItem } from '../../../shared/ui/phone/phone-seg.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { PdTPipe } from './pd-t.pipe';
import type { TopBy } from './phone-dash.model';
import { pd } from './phone-dash-strings';
import { PhoneDashView } from './phone-dash.view';

@Component({
  selector: 'section[phThree]',
  imports: [
    GlideDirective,
    LiveArcDirective,
    LiveKDirective,
    LiveTextDirective,
    PdTPipe,
    PhoneSegComponent,
    SectionHeadComponent,
  ],
  host: { class: 'ph-three' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let v = view.top();
    <div mjSecHead icon="bars" [heading]="'pdTop' | pdT" [line]="'pdTopD' | pdT"></div>
    <div mjPhoneSeg look="pill" [label]="'pdTop' | pdT" [items]="tabs" [value]="view.topBy()" (valueChange)="by($event)"></div>
    @if (v.rows.length) {
      <ol class="ph-card ph-top3" [mjGlide]="v.rows" glideRise="ph-rise">@for (r of v.rows; track r.id) {<li [attr.data-id]="r.id"><i>{{ r.rank }}</i><span>{{ r.name }}</span><span class="ph-bar" aria-hidden="true"><i [mjLiveK]="r.k" liveIntro></i></span><b [mjLive]="r.share" liveIntro></b></li>}</ol>
      <div class="ph-card ph-sum"><span class="ph-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="44"/><circle class="arc" cx="50" cy="50" r="44" pathLength="100" [mjLiveArc]="v.k" liveIntro transform="rotate(-90 50 50)"/></svg><b [mjLive]="v.share" liveIntro></b></span><span class="ph-sum-l">{{ 'pdTopSum' | pdT }}</span><span class="ph-sum-n">{{ 'pdTopAll' | pdT }}<b [mjLive]="v.votes" liveIntro></b></span></div>
    } @else {<p class="ph-card ph-none">{{ 'pdNone' | pdT }}</p>}`,
})
export class PhThreeComponent {
  protected readonly view = inject(PhoneDashView);
  protected readonly tabs: PhoneSegItem[] = [
    { v: 'votes', label: pd('pdTopVotes') },
    { v: 'turnout', label: pd('pdTopTurnout') },
  ];
  protected by(v: string): void {
    this.view.topBy.set(v as TopBy);
  }
}
