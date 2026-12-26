import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { LiveArcDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { PdTPipe } from './pd-t.pipe';
import { PhoneDashView } from './phone-dash.view';

@Component({
  selector: 'section[phSexes]',
  imports: [
    GlyphComponent,
    LiveArcDirective,
    LiveTextDirective,
    PdTPipe,
    SectionHeadComponent,
    TPipe,
  ],
  host: { class: 'ph-card ph-sexes' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div mjSecHead [heading]="'pdSex' | pdT" [line]="'pdSexD' | pdT"><span ic class="ph-duo" aria-hidden="true"><i class="m"><span mjGlyph="m"></span></i><i class="f"><span mjGlyph="f"></span></i></span>@if (view.live(); as l) {<span class="ph-live">{{ l }}</span>}</div>
    <div class="ph-pair">@for (s of view.sexes(); track s.sex) {<div class="ph-sex" [class]="s.sex">
      <span class="ph-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="44"/><circle class="arc" cx="50" cy="50" r="44" pathLength="100" [mjLiveArc]="s.k" liveIntro transform="rotate(-90 50 50)"/></svg><span [mjGlyph]="s.sex"></span></span>
      <span class="ph-sex-t"><span>{{ s.label }}@if (s.lead) {<i class="ph-lead" aria-hidden="true"></i><span class="mj-sr">{{ 'pdLeads' | pdT }}</span>}</span><b [attr.data-fig]="'pulse.' + s.sex + '.turnout'" [mjLive]="s.turnout" liveIntro></b></span>
      <span class="ph-sex-n"><b [mjLive]="s.voted" liveIntro></b> / <span [mjLive]="s.reg" liveIntro></span></span></div>}</div>
    @for (b of view.splits(); track b.key) {<div class="ph-split"><p><span>{{ b.label }}</span><b [mjLive]="b.total"></b></p><div class="ph-split-b"><span class="m" [style.--k]="b.m.k"><span class="mj-sr">{{ 'male' | t }}</span><span [mjLive]="b.m.text"></span></span><span class="f" [style.--k]="b.f.k"><span class="mj-sr">{{ 'female' | t }}</span><span [mjLive]="b.f.text"></span></span></div></div>}
    <p class="ph-legend" aria-hidden="true"><span class="m">{{ 'male' | t }}</span><span class="f">{{ 'female' | t }}</span></p>`,
})
export class PhSexesComponent {
  protected readonly view = inject(PhoneDashView);
}
