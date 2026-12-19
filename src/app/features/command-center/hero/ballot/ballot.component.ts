import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { FRAME_SCOPE, FrameLoop } from '../../../../shared/motion/frame-loop.service';
import { ornaments } from '../../../../shared/motion/effects-tier';
import { LOGO_DARK, logoFor } from '../../../../shared/ui/brand';
import { ViewportState } from '../../../../core/screen/viewport.state';
import { bt } from './ballot-strings';
import {
  BALLOT_STILL,
  ballotArt,
  ballotAt,
  type BallotFrame,
  LOOP,
  nextCue,
  STEPS,
} from './ballot.model';
import { DigitsPipe } from '../../../../shared/ui/format.pipes';

@Component({
  selector: 'div[mvBallot]',
  templateUrl: './ballot.component.html',
  imports: [DigitsPipe],
  styleUrls: ['./ballot.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'mj-ballot mv',
    'aria-hidden': 'true',
  },
})
export class BallotComponent {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly scope = inject(FRAME_SCOPE);
  protected readonly art = ballotArt();
  protected readonly steps = STEPS;
  private readonly viewport = inject(ViewportState);
  protected readonly logo = computed(() => logoFor(LOGO_DARK, this.viewport.form() === 'flow'));
  protected readonly s = {
    step: STEPS.map((_, i) => bt('mvStep', { n: i + 1, t: STEPS.length })),
    civil: bt('mvCivil'),
    tap: bt('mvTap'),
    civilOk: bt('mvCivilOk'),
    face: bt('mvFace'),
    verify: bt('mvVerify'),
    faceOk: bt('mvFaceOk'),
    app: bt('mvApp'),
    swipe: bt('mvSwipe'),
    recorded: bt('mvRecorded'),
  };

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const scr = this.host.querySelector<HTMLElement>('.mv-scr')!;
      const parts = {
        scr,
        views: STEPS.map((k) => scr.querySelector<HTMLElement>('.mv-' + k)!),
        segs: Array.from(scr.querySelectorAll<HTMLElement>('.mv-steps i')),
      };
      if (!ornaments()) {
        paint(parts, BALLOT_STILL);
        return;
      }
      let at = 0,
        since = 0,
        timer: ReturnType<typeof setTimeout> | undefined;
      const play = () => {
        paint(parts, ballotAt(at));
        since = performance.now();
        timer = setTimeout(
          () => {
            at = nextCue(at);
            if (at >= LOOP) at = 0;
            play();
          },
          nextCue(at) - at,
        );
      };
      const hold = () => {
        clearTimeout(timer);
        at = Math.min(at + performance.now() - since, nextCue(at) - 1);
      };
      const handle = this.frames.add({ paused: hold, resumed: play }, this.scope);
      if (!this.frames.isPaused(this.scope)) play();
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        handle.stop();
      });
    });
  }
}

interface Parts {
  scr: HTMLElement;
  views: HTMLElement[];
  segs: HTMLElement[];
}

function paint(p: Parts, f: BallotFrame): void {
  p.scr.dataset['s'] = f.screen;
  p.views.forEach((v, i) => {
    v.classList.toggle('run', f.run[i]!);
    v.classList.toggle('ok', f.ok[i]!);
  });
  p.segs.forEach((g, i) => (g.className = f.seg[i]!));
}
