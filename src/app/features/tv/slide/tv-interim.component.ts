import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { InterimStore } from '../../../data/interim.store';
import { restartAnimation } from '../../../shared/motion/restart-animation';
import { DigitsPipe, FmtPipe, SharePipe } from '../../../shared/ui/format.pipes';
import { FitLineDirective } from '../../../shared/ui/fit-line.directive';
import { IconComponent } from '../../../shared/ui/icon.component';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
import { TvTPipe as TPipe } from '../../../shared/ui/tv-t.pipe';
import { interimGov, InterimRow, seatCols } from '../tv-interim.model';
import { TvSlide } from '../tv-slide.model';

@Component({
  selector: 'div[appTvInterim]',
  imports: [
    FmtPipe,
    SharePipe,
    TPipe,
    IconComponent,
    CandidatePhotoComponent,
    DigitsPipe,
    FitLineDirective,
  ],
  host: { class: 'tv-int' },
  templateUrl: './tv-interim.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvInterimComponent {
  readonly slide = input.required<TvSlide>();
  readonly wilayat = input.required<number | null>();

  private readonly store = inject(InterimStore);
  private readonly hero = viewChild<ElementRef<HTMLElement>>('hero');

  protected readonly gov = computed(() => {
    const s = this.slide();
    return s.kind === 'gov'
      ? { name: s.name, ...interimGov(s.wilayat, this.store.results()) }
      : null;
  });
  protected readonly featured = computed((): InterimRow | null => {
    const g = this.gov();
    if (!g) return null;
    return g.rows.find((r) => r.id === this.wilayat()) ?? g.rows[0] ?? null;
  });
  protected readonly lit = computed(() => this.featured()?.id ?? null);

  constructor() {
    effect(() => {
      this.lit();
      const el = this.hero()?.nativeElement;
      if (el) untracked(() => restartAnimation(el, 'swap'));
    });
  }

  protected readonly seatCols = seatCols;

  protected seatW(f: InterimRow, v: number): number {
    const top = f.leaders[0]?.v ?? 0;
    return top > 0 ? Math.min(1, v / top) : 0;
  }
}
