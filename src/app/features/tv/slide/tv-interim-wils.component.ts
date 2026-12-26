import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { InterimStore } from '../../../data/interim.store';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { GlideDirective } from '../../../shared/motion/glide.directive';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { DigitsPipe } from '../../../shared/ui/format.pipes';
import { t as tvT } from '../../../shared/ui/tv-strings';
import { TvRollDirective } from '../motion/tv-roll.directive';
import { INT_STEP, interimGov } from '../tv-interim.model';
import { TvSlide } from '../tv-slide.model';

@Component({
  selector: 'div[appTvInterimWils]',
  imports: [DigitsPipe, GlideDirective, TvRollDirective],
  host: {
    class: 'tv-ih tv-iw',
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[style.--per]': 'per',
  },
  templateUrl: './tv-interim-wils.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvInterimWilsComponent {
  readonly slide = input.required<TvSlide>();
  readonly wilayat = input.required<number | null>();

  private readonly store = inject(InterimStore);
  private readonly frames = inject(FrameLoop);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  protected readonly per = INT_STEP + 'ms';

  protected readonly rows = computed(() => {
    const s = this.slide();
    return s.kind === 'gov' ? interimGov(s.wilayat, this.store.results()).rows : [];
  });
  protected readonly label = computed(() => {
    const s = this.slide();
    return s.kind === 'gov' ? tvT('intWilsL', { g: s.name }) : null;
  });
  protected readonly at = computed(() => {
    const rows = this.rows(),
      i = rows.findIndex((r) => r.id === this.wilayat());
    return i < 0 && rows.length ? 0 : i;
  });

  protected came(e: AnimationEvent): void {
    if (e.target === e.currentTarget) (e.target as Element).classList.remove('tv-iw-in');
  }

  constructor() {
    effect(() => {
      const at = this.at(),
        list = this.list()?.nativeElement;
      if (at < 0 || !list) return;
      let top: number | null = null;
      this.frames.once(
        {
          read: () => {
            const row = list.querySelectorAll<HTMLElement>('.tv-iw-r')[at];
            if (!row || list.scrollHeight <= list.clientHeight) return;
            top = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
          },
          write: () => {
            if (top !== null) list.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
          },
        },
        'tv',
      );
    });
  }
}
