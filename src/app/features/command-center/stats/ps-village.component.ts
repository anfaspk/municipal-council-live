import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { LiveKDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { BarsComponent } from '../../../shared/ui/phone/bars.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { PsTPipe } from './ps-t.pipe';
import { StatsView } from './stats.view';

@Component({
  selector: 'div[psVillage]',
  imports: [BarsComponent, LiveKDirective, LiveTextDirective, PsTPipe, SectionHeadComponent],
  host: { class: 'ps-village' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="ps-card"><div mjSecHead icon="funnel" [heading]="'psFunnel' | psT" [line]="'psFunnelD' | psT"></div>
      <ul class="ps-funnel">@for (s of view.funnel(); track s.key) {<li [class]="s.key"><span>{{ s.label }}</span><b [mjLive]="s.n" liveIntro></b><i aria-hidden="true" [mjLiveK]="s.k" liveIntro></i></li>}</ul></section>
    @let r = view.rate();
    <section class="ps-card"><div mjSecHead icon="bars" [heading]="'psRate' | psT" [line]="'psRateD' | psT"></div>
      @if (!view.ready()) {<p class="ps-none" role="status">{{ 'psNotIn' | psT }}</p>} @else if (r.none) {<p class="ps-none">{{ 'psRate0' | psT }}</p>} @else {<div mjBars [label]="r.said" [groups]="r.groups" [axis]="false" [max]="100" [ref]="r.ref" liveIntro></div>
      @if (r.hi) {<p class="ps-hi">{{ r.hi }}</p>}}</section>`,
})
export class PsVillageComponent {
  protected readonly view = inject(StatsView);
}
