import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { sharePct } from '../../domain/format';
import { WCand } from '../../domain/winners/winners';
import { CountUpDirective } from '../../shared/motion/count-up.directive';
import { PhotoImgDirective } from '../../shared/ui/photo/photo-img.directive';
import { posKey, sparks } from './winners.model';
import { WnTPipe } from './wn-t.pipe';
const SPARKS = sparks(18);
@Component({
  selector: 'article.wn-card[wnCard]',
  imports: [CountUpDirective, PhotoImgDirective, WnTPipe],
  host: {
    '[class.ini]': "state() === 'none'",
    '[class.pic]': "state() === 'shown'",
    '[class.ph-wait]': "state() === 'wait'",
    '[class.ph-late]': "state() === 'late'",
  },
  templateUrl: './winner-card.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WinnerCardComponent {
  readonly cand = input.required<WCand>();
  readonly priority = input(false, { transform: booleanAttribute });
  private readonly ph = viewChild(PhotoImgDirective);
  protected readonly sparks = SPARKS;
  protected readonly posKey = posKey;
  protected readonly state = computed(() => this.ph()?.state() ?? 'wait');
  protected readonly early = computed(() => !!this.ph()?.now());
  protected readonly share = computed(() => sharePct(this.cand().share));
  protected readonly part = computed(() => {
    const p = this.cand().share;
    return p === null ? null : Math.max(0, Math.min(1, p / 100));
  });
}
