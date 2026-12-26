import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, sharePct } from '../../../domain/format';
import type { WCand } from '../../../domain/winners/winners';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { PhotoImgDirective } from '../../../shared/ui/photo/photo-img.directive';
import { WfIconComponent } from './wf-icon.component';
import { WfTPipe } from './wf-t.pipe';
import { placeKey } from './winners-flow.model';

@Component({
  selector: 'article[wfWinner]',
  imports: [LiveTextDirective, PhotoImgDirective, WfIconComponent, WfTPipe],
  host: { class: 'wf-card', '[class.pic]': "state() === 'shown'" },
  template: `<div class="wf-arch"><svg class="wf-ogee" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M1 100V46C1 27 34 27 50 1C66 27 99 27 99 46V100"/><path class="b" d="M6 100V48C6 32 37 31 50 10C63 31 94 32 94 48V100"/></svg>
      <div class="wf-frame mj-av" [class.wait]="state() === 'wait'" [class.late]="state() === 'late'"><span class="wf-ini" aria-hidden="true">{{ cand().ini }}</span><img class="wf-img" [mjPhotoImg]="cand().pics" card [priority]="first()" [class.on]="state() === 'shown'" alt="" width="300" height="342"></div>
      <span class="wf-place" [class.first]="cand().pos === 1"><i aria-hidden="true">{{ num(cand().pos) }}</i>{{ place() | wfT: { n: cand().pos } }}</span>
      <button type="button" class="wf-cshare" [attr.aria-label]="'wfShareCand' | wfT: { name: cand().name }" (click)="shared.emit()"><svg wfIcon="share"></svg></button></div>
    <div class="wf-plate"><h3 class="wf-cname" lang="ar">{{ cand().name }}</h3>
      <div class="wf-fig"><span class="wf-won">@if (cand().pos === 1) {<svg class="cup" wfIcon="cup"></svg>}<b><svg wfIcon="check"></svg>{{ 'wfWon' | wfT }}</b></span>
        <span class="wf-figs"><span class="wf-votes" [attr.data-fig]="'win.' + cand().id + '.votes'"><b [mjLive]="votes()" liveIntro></b><small>{{ 'wnVotes' | wfT }}</small></span><span class="wf-pct" [attr.data-fig]="'win.' + cand().id + '.share'"><b [mjLive]="share()" liveIntro></b><small class="mj-sr">{{ 'wnShare' | wfT }}</small></span></span></div></div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WfWinnerComponent {
  readonly cand = input.required<WCand>();
  readonly first = input(false);
  readonly shared = output<void>();
  private readonly ph = viewChild(PhotoImgDirective);
  protected readonly state = computed(() => this.ph()?.state() ?? 'wait');
  protected readonly num = fmt;
  protected readonly place = computed(() => placeKey(this.cand().pos));
  protected readonly votes = computed(() => figure(this.cand().votes));
  protected readonly share = computed(() => sharePct(this.cand().share));
}
export const figure = (n: number | null): string => (n === null ? '—' : fmt(n));
