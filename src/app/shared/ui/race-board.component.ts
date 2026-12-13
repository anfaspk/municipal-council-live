import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CountUpDirective, CountUpGroup } from '../motion/count-up.directive';
import { FRAME_SCOPE, FrameLoop } from '../motion/frame-loop.service';
import { Glide } from '../motion/glide';
import { reducedMotion } from '../motion/reduced-motion';
import { restartAnimation } from '../motion/restart-animation';
import { FitLineDirective } from './fit-line.directive';
import { DigitsPipe, FmtPipe, SharePipe } from './format.pipes';
import { IconComponent } from './icon.component';
import { CandidatePhotoComponent } from './photo/candidate-photo.component';
import { RaceView, restGrid } from './race-board.model';
import { TvTPipe as TPipe } from './tv-t.pipe';

interface Seen {
  v: string;
  seat: boolean;
  card: boolean;
}

@Component({
  selector: 'div[mjRaceBoard]',
  imports: [
    CountUpDirective,
    FitLineDirective,
    FmtPipe,
    SharePipe,
    TPipe,
    IconComponent,
    CandidatePhotoComponent,
    DigitsPipe,
  ],
  providers: [CountUpGroup],
  host: { class: 'rs-race', '[class.rs-dense]': 'grid().dense' },
  templateUrl: './race-board.component.html',
  styleUrls: ['./race-board.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RaceBoardComponent {
  readonly race = input.required<RaceView>({ alias: 'mjRaceBoard' });

  readonly drawWins = input<readonly string[]>([]);
  readonly extraGridRows = input(0);
  protected readonly gridCandidates = computed(() => {
    const r = this.race();
    return !this.duelNext() && r.next ? [{ ...r.next, d: '0.22' }, ...r.rest] : r.rest;
  });
  protected readonly grid = computed(() =>
    restGrid(this.gridCandidates().length + this.extraGridRows()),
  );
  protected readonly duelNext = computed(() => {
    const r = this.race();
    return r.seatCards.length === 1 ? r.next : null;
  });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly counts = inject(CountUpGroup);
  private seen = new Map<string, Seen>();
  private readonly glide = new Glide(this.host, 'rs-rise');

  constructor() {
    afterRenderEffect(() => {
      this.race();
      this.moved();
    });
    const first = inject(FrameLoop).once(
      {
        write: () => {
          const enter = this.host.closest('.rs-enter') && !this.host.closest('.cx-pv.now');
          if (enter && !this.still()) this.counts.play('rs');
        },
      },
      inject(FRAME_SCOPE),
    );
    inject(DestroyRef).onDestroy(() => first.stop());
  }

  private still(): boolean {
    return reducedMotion() || !!this.host.closest('.tva-still');
  }

  private moved(): void {
    const nodes = Array.from(this.host.querySelectorAll<HTMLElement>('[data-id]')),
      now = new Map<string, Seen>(),
      still = this.still();
    nodes.forEach((n) =>
      now.set(n.dataset['id']!, {
        v: n.dataset['v'] ?? '',
        seat: n.classList.contains('rs-seat'),
        card: n.classList.contains('rs-hero'),
      }),
    );
    const before = this.seen;
    this.seen = now;
    this.counts.live = !still;
    this.glide.update(nodes, still, (n) => (n.classList.contains('rs-hero') ? 0.012 : 0.035));
    if (!before.size || still) return;
    nodes.forEach((n) => {
      const p = before.get(n.dataset['id']!),
        q = now.get(n.dataset['id']!)!;
      if (!p) return;
      if (q.seat && !p.seat) restartAnimation(n, 'rs-gain');
      const v = n.querySelector('.rs-val');
      if (v && p.v && q.v !== p.v && !q.card) restartAnimation(v, 'rs-bump');
    });
  }
}
