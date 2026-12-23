import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import { ct } from '../../../core/i18n/count-strings';
import { CGov, countGov, countRace, CWil } from '../../../domain/count/count';
import { name, pct } from '../../../domain/format';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { DigitsPipe, NamePipe } from '../../../shared/ui/format.pipes';
import { IconComponent } from '../../../shared/ui/icon.component';
import { seatHolders, STATUS_LABEL } from '../stage/stage-markup';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
import { resultOf } from '../../../domain/count/result';
import { CountResult } from './panel-parts';

export interface RailView {
  gov: CGov;
  wil: string;
  per: number;
  on: boolean;
}
export interface RailPick {
  wil: CWil;
  row: HTMLElement;
}
@Component({
  selector: 'nav[countRail]',
  templateUrl: './wilayat-rail.component.html',
  imports: [CandidatePhotoComponent, CountResult, DigitsPipe, IconComponent, NamePipe],
  host: {
    class: 'cx-rail',
    '[class.on]': '!!view()?.on',
    '[inert]': '!view()?.on',
    '[attr.aria-label]': "text('cxRailL', { g: govName() })",
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WilayatRail {
  readonly view = input.required<RailView | null>({ alias: 'countRail' });
  readonly pick = output<RailPick>();
  readonly oman = output<void>();
  protected readonly text = ct;
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly frames = inject(FrameLoop);
  protected readonly govName = computed(() => name(this.view()?.gov));
  protected readonly sum = computed(() => {
    const g = this.view()?.gov,
      s = g && countGov(g);
    return s ? { n: s.n, share: s.known ? pct(s.p) : '—', k: Math.min(1, s.p / 100) } : null;
  });
  protected readonly rows = computed(() =>
    (this.view()?.gov.wil ?? []).map((w) => {
      const r = countRace(w),
        { open, held } = seatHolders(w, r);
      return {
        w,
        held,
        tie: open,
        share: w.unread ? '—' : pct(r.p),
        dash: Math.min(100, r.p).toFixed(2) + ' 100',
        status: w.unread ? '' : ct(open ? 'cxTieS' : STATUS_LABEL[w.st]),
        result: resultOf(w),
      };
    }),
  );
  protected readonly at = computed(() => this.rows().findIndex((r) => r.w.n === this.view()?.wil));
  constructor() {
    effect(() => {
      const at = this.at(),
        list = this.list()?.nativeElement;
      if (at < 0 || !list) return;
      let top: number | null = null;
      this.frames.once(
        {
          read: () => {
            const row = list.querySelectorAll<HTMLElement>('.cx-rl')[at];
            if (!row || list.scrollHeight <= list.clientHeight) return;
            top = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
          },
          write: () => {
            if (top !== null) list.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
          },
        },
        'wall',
      );
    });
  }
}
