import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { CEvent } from '../../../domain/count/count';
import { ct } from '../../../core/i18n/count-strings';
import { name } from '../../../domain/format';
import { CountStar } from './panel-parts';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
@Component({
  selector: 'div.ctv-banner',
  template: `<span class="k"><svg countStar></svg>{{ text('cJust') }}</span
    ><b>{{ event().w.n }}</b
    ><span class="g">{{ name(event().gov) }}</span
    ><span class="w">
      <!-- A name is followed directly by the next separator: no whitespace before the block ends. -->
      <!-- prettier-ignore -->
      @for (candidate of event().winners; track candidate.id) {@if (!$first) {<s></s>}<i class="cx-av" [class.ph]="!!candidate.pics" mjPhoto [pics]="candidate.pics" [ini]="candidate.ini"></i>{{ name(candidate) }}}
    </span>`,
  imports: [CandidatePhotoComponent, CountStar],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountBanner {
  readonly event = input.required<CEvent>();
  protected readonly text = ct;
  protected readonly name = name;
}
