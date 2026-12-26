import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { Glide } from '../../../shared/motion/glide';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { DigitsPipe, FmtPipe, SharePipe } from '../../../shared/ui/format.pipes';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
import { RaceView, restGrid } from '../../../shared/ui/race-board.model';
import { CfIconComponent } from './cf-icon.component';
import { CfTPipe } from './cf-t.pipe';

@Component({
  selector: 'div[cfBoard]',
  imports: [
    CfIconComponent,
    CfTPipe,
    CountUpDirective,
    FmtPipe,
    LiveTextDirective,
    SharePipe,
    CandidatePhotoComponent,
    DigitsPipe,
  ],
  providers: [CountUpGroup],
  host: { class: 'cf-board', '[style.--cols]': 'grid().cols' },
  template: `@let r = race();
    @if (holders().length) {
      <div class="cf-seats">
        @for (c of holders(); track c.id) {
          <article class="cf-seat" [class.one]="r.seats === 1" [attr.data-id]="c.id">
            <span class="cf-av lg" mjPhoto [pics]="c.pics" [ini]="c.ini" card></span>
            <div class="cf-who"><span class="cf-badge"><svg cfIcon="medal"></svg>{{ 'cfSeatN' | cfT: { n: c.seat } }}@if (drawWins().includes(c.id)) {<em class="cf-drawn">{{ 'cfDrawnTag' | cfT }}</em>}</span><b class="cf-nm" lang="ar">{{ c.name }}</b></div>
            <div class="cf-vp"><b class="mj-num" [mjCountUp]="c.v" [countDuration]="900"></b><span class="mj-num"><bdi [mjLive]="c.share | share" [liveMs]="900"></bdi></span></div>
          </article>
        }
      </div>
    }
    @if (level().length) {
      <div class="cf-level">
        @for (c of level(); track c.id) {
          <article class="cf-up" [attr.data-id]="c.id">
            <span class="cf-av md" mjPhoto [pics]="c.pics" [ini]="c.ini" card></span>
            <span class="cf-badge"><svg cfIcon="star"></svg>{{ (tie() ? 'cfLevel' : 'cfLevelNow') | cfT: { n: c.seat } }}</span>
            <b class="cf-nm" lang="ar">{{ c.name }}</b>
            <div class="cf-vp sm"><b class="mj-num" [mjCountUp]="c.v" [countDuration]="900"></b><span class="mj-num"><bdi [mjLive]="c.share | share" [liveMs]="900"></bdi></span></div>
          </article>
        }
      </div>
    }
    @if (r.next; as nx) {
      @if (r.seats === 1 && holders().length === 1) {
        <article class="cf-seat one cf-duel" [attr.data-id]="nx.id">
          <span class="cf-av lg" mjPhoto [pics]="nx.pics" [ini]="nx.ini" card></span>
          <div class="cf-who"><span class="cf-badge">{{ 'cfNext' | cfT }}</span><b class="cf-nm" lang="ar">{{ nx.name }}</b>@if (nx.need !== null) {<span class="cf-need mj-num" [mjLive]="'cfNeed' | cfT: { n: (nx.need | fmt) }" [liveMs]="900"></span>}</div>
          <div class="cf-vp"><b class="mj-num" [mjCountUp]="nx.v" [countDuration]="900"></b><span class="mj-num"><bdi [mjLive]="nx.share | share" [liveMs]="900"></bdi></span></div>
        </article>
      } @else {
        @if (nx.need !== null) {<p class="cf-line"><i aria-hidden="true"></i>{{ 'cfLine' | cfT: { n: (nx.need | fmt), s: r.seats } }}</p>}
        <p class="cf-micro">{{ 'cfNext' | cfT }}</p>
        <ol class="cf-cands"><li class="cf-cr" [attr.data-id]="nx.id"><span class="cf-pos mj-num">{{ nx.rank | digits }}</span><span class="cf-av sm" mjPhoto [pics]="nx.pics" [ini]="nx.ini"></span><span class="cf-cr-m"><b class="cf-nm" lang="ar">{{ nx.name }}</b><span class="cf-cbar" aria-hidden="true"><i [style.--k]="nx.w"></i></span></span><span class="cf-vp sm"><b class="mj-num" [mjCountUp]="nx.v" [countDuration]="900"></b><span class="mj-num"><bdi [mjLive]="nx.share | share" [liveMs]="900"></bdi></span></span></li></ol>
      }
    }
    @if (r.rest.length || nota() !== null) {
      <p class="cf-micro">{{ (holders().length || level().length ? 'cfRest' : 'cfAll') | cfT: { a: r.restFrom, b: r.restTo } }}</p>
      <ol class="cf-cands cf-rest">
        @for (c of r.rest; track c.id) {
          <li class="cf-cr" [attr.data-id]="c.id"><span class="cf-pos mj-num">{{ c.rank | digits }}</span><span class="cf-av sm" mjPhoto [pics]="c.pics" [ini]="c.ini"></span><span class="cf-cr-m"><b class="cf-nm" lang="ar">{{ c.name }}</b><span class="cf-cbar" aria-hidden="true"><i [style.--k]="c.w"></i></span></span><span class="cf-vp sm"><b class="mj-num" [mjCountUp]="c.v" [countDuration]="900"></b><span class="mj-num"><bdi [mjLive]="c.share | share" [liveMs]="900"></bdi></span></span></li>
        }
        @if (nota(); as n) {
          <li class="cf-cr other"><span class="cf-pos"></span><span class="cf-av sm none" aria-hidden="true"></span><span class="cf-cr-m"><b class="cf-nm">{{ 'cxNota' | cfT }}</b></span><span class="cf-vp sm"><b class="mj-num" [mjLive]="n.v | fmt" [liveMs]="900"></b><span class="mj-num"><bdi [mjLive]="n.p | share" [liveMs]="900"></bdi></span></span></li>
        }
      </ol>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfBoardComponent {
  readonly race = input.required<RaceView>({ alias: 'cfBoard' });
  readonly tie = input(false);
  readonly drawWins = input<readonly string[]>([]);
  readonly nota = input<{ v: number; p: number | null } | null>(null);
  protected readonly holders = computed(() => this.race().seatCards.filter((c) => !c.level));
  protected readonly level = computed(() => this.race().seatCards.filter((c) => c.level));
  protected readonly grid = computed(() => restGrid(this.race().rest.length, 1));

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly glide = new Glide(this.host, 'cf-rise');

  constructor() {
    const counts = inject(CountUpGroup);
    afterRenderEffect(() => {
      this.race();
      const still = reducedMotion() || !!this.host.closest('.cf.still');
      counts.live = !still;
      this.glide.update(
        Array.from(this.host.querySelectorAll<HTMLElement>('[data-id]')),
        still,
        (n) => (n.classList.contains('cf-cr') ? 0.03 : 0.012),
      );
    });
  }
}
