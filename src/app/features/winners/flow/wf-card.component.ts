import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { sharePct } from '../../../domain/format';
import { WCand } from '../../../domain/winners/winners';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { PhotoImgDirective } from '../../../shared/ui/photo/photo-img.directive';
import { WfIconComponent } from './wf-icon.component';
import { WfTPipe } from './wf-t.pipe';
import { posKey } from '../winners.model';
import { CardSize } from './winners-flow.model';
@Component({
  selector: 'article[wfCard]',
  imports: [CountUpDirective, PhotoImgDirective, WfIconComponent, WfTPipe],
  providers: [CountUpGroup],
  host: { class: 'wf-card', '[class]': 'size()', '[class.pic]': 'shown()' },
  template: `<div class="wf-por">
      <div class="wf-frame mj-av" [class.wait]="state() === 'wait'" [class.late]="state() === 'late'">
        <span class="wf-ini" aria-hidden="true">{{ cand().ini }}</span>
        <img class="wf-img" [mjPhotoImg]="cand().pics" card [priority]="first()" [class.on]="shown()" alt="" width="300" height="342">
      </div>
      <span class="wf-seal"><span class="wf-medal" aria-hidden="true"><svg wfIcon="check"></svg></span>{{ posKey(cand().pos) | wfT: { n: cand().pos } }}</span>
    </div>
    <div class="wf-plate">
      <h3 class="wf-cname" lang="ar">{{ cand().name }}</h3>
      <p class="wf-fig">
        <span class="wf-votes" [attr.data-fig]="'win.' + cand().id + '.votes'">@if (cand().votes !== null) {<b [mjCountUp]="cand().votes ?? 0" countGroup="wf" [countDuration]="1400"></b>} @else {<b>—</b>}<small>{{ 'wnVotes' | wfT }}</small></span>
        <span class="wf-pct" [attr.data-fig]="'win.' + cand().id + '.share'"><b>{{ share() }}</b><small>{{ 'wnShare' | wfT }}</small></span>
      </p>
      @if (part() !== null) {<i class="wf-part" aria-hidden="true" [style.--w]="part()"></i>}
      <button type="button" class="wf-cshare" [attr.aria-label]="'wfShareCand' | wfT: { name: cand().name }" (click)="shared.emit()"><svg wfIcon="share"></svg></button>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WfCardComponent {
  readonly cand = input.required<WCand>();
  readonly size = input<CardSize>('two');
  readonly first = input(false);
  readonly still = input(false);
  readonly shared = output<void>();

  private readonly ph = viewChild(PhotoImgDirective);
  protected readonly posKey = posKey;
  protected readonly state = computed(() => this.ph()?.state() ?? 'wait');
  protected readonly shown = computed(() => this.state() === 'shown');
  protected readonly share = computed(() => sharePct(this.cand().share));
  protected readonly part = computed(() => {
    const p = this.cand().share;
    return p === null ? null : Math.max(0, Math.min(1, p / 100));
  });
  constructor() {
    const group = inject(CountUpGroup);
    afterNextRender(() => {
      if (!this.still()) group.play('wf');
    });
  }
}
