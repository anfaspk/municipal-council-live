import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  output,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../domain/format';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { DigitsPipe, FmtPipe, SharePipe } from '../../../shared/ui/format.pipes';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
import { TvView } from '../tv.view';
import { TvfIconComponent } from './tvf-icon.component';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { TvfTabsComponent } from './tvf-tabs.component';
import { TvfTPipe } from './tvf-t.pipe';

@Component({
  selector: 'section[tvfRes]',
  imports: [
    FmtPipe,
    LiveTextDirective,
    SharePipe,
    CandidatePhotoComponent,
    TvfIconComponent,
    TvfTabsComponent,
    TvfTPipe,
    DigitsPipe,
  ],
  host: { class: 'tvf-story tvf-res' },
  template: `@if (view.results(); as g) {
    <div tvfTabs></div>
    <p class="tvf-sub">{{ 'intSub' | tvfT: { n: g.rows.length } }} · {{ 'intVotes' | tvfT: { n: num(g.votes) } }}@if (view.toAt(); as at) {&ngsp;· <span class="tvf-until">{{ 'intUntil' | tvfT: { t: at } }}</span>}</p>
    <div class="tvf-chips-row" #chips role="group" [attr.aria-label]="'tvfWils' | tvfT">
      @for (r of g.rows; track r.id) {<button type="button" class="tvf-wchip" [class.on]="lit() === r.i" [attr.aria-pressed]="lit() === r.i" [attr.data-w]="r.i" (click)="picked.emit(r.i)">{{ r.name }}</button>}
    </div>
    @if (view.featured(); as f) {
      <section class="tvf-card" [attr.aria-label]="f.name">
        <div class="tvf-wh"><svg tvfIcon="ballot"></svg><div><span class="tvf-micro">{{ 'intWil' | tvfT }}</span><b>{{ f.name }}</b></div>
          @if (f.wil; as w) {@if (f.seats) {<span class="tvf-chip sm">{{ 'resSeatsN' | tvfT: { n: f.seats } }}</span>}<span class="tvf-chip sm">{{ 'resCands' | tvfT: { n: w.candCount } }}</span>}</div>
        @if (!f.wil) {<p class="tvf-wait"><i></i>{{ 'intWait' | tvfT }}</p>} @else {
          <ol class="tvf-cfirst" [attr.aria-label]="'intAll' | tvfT">
            @for (x of f.cands.slice(0, TOP); track x.c.id) {<li class="tvf-nrow"><span class="tvf-pos">{{ x.c.pos | digits }}</span><span class="tvf-av sm" mjPhoto [pics]="x.c.pics" [ini]="x.c.ini"></span><b class="tvf-nm" data-api lang="ar">{{ x.c.name }}</b><span class="tvf-vp sm"><b [attr.data-fig]="'tv.int.' + x.c.id + '.votes'" [mjLive]="x.c.v | fmt"></b><span [attr.data-fig]="'tv.int.' + x.c.id + '.share'" [mjLive]="x.c.vP | share"></span></span></li>}
          </ol>
          @if (f.other; as o) {<p class="tvf-other"><span>{{ 'intOther' | tvfT }}</span><b [mjLive]="o.v | fmt"></b><span [mjLive]="o.vP | share"></span></p>}
        }
      </section>
      @if (f.wil; as w) {<button type="button" class="tvf-all" (click)="all.emit()">{{ 'tvfAllCand' | tvfT: { n: w.cands.length } }}<svg tvfIcon="up"></svg></button>}
    }
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvfResultsComponent {
  protected readonly view = inject(TvView);
  readonly all = output<void>();
  readonly picked = output<number>();
  protected readonly lit = computed(() => this.view.featured()?.i ?? -1);
  private readonly chips = viewChild<ElementRef<HTMLElement>>('chips');
  protected readonly num = fmt;
  protected readonly TOP = 4;

  constructor() {
    const frames = inject(FrameLoop);
    effect(() => {
      const i = this.lit(),
        row = this.chips()?.nativeElement;
      if (!row || i < 0) return;
      let by = 0;
      untracked(() =>
        frames.once({
          read: () => {
            const chip = row.querySelector<HTMLElement>('[data-w="' + i + '"]');
            if (!chip) return;
            const c = chip.getBoundingClientRect(),
              r = row.getBoundingClientRect();
            by = c.left + c.width / 2 - (r.left + r.width / 2);
          },
          write: () => {
            if (Math.abs(by) > 1)
              row.scrollBy({ left: by, behavior: reducedMotion() ? 'auto' : 'smooth' });
          },
        }),
      );
    });
  }
}
