import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, pct, pctNum, pctSign } from '../../../domain/format';
import { LiveKDirective, LiveMarksDirective, LiveTextDirective } from '../../motion/live.directive';
import { GlyphComponent } from '../glyph.component';
import { PhIconComponent } from './ph-icon.component';
import { ph } from './ph-strings';
import { PhTPipe } from './ph-t.pipe';
import { ringTicks, TICKS, type TurnoutFigs } from './turnout.model';

@Component({
  selector: 'section[mjTurnout]',
  imports: [
    GlyphComponent,
    LiveKDirective,
    LiveMarksDirective,
    LiveTextDirective,
    PhIconComponent,
    PhTPipe,
  ],
  styleUrl: './turnout-card.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-tcard', '[attr.aria-label]': 'label()' },
  template: `<svg class="mj-tcard-dunes" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M0 34C70 8 120 40 190 36S320 2 400 30V100H0Z"/><path class="b" d="M0 66C60 46 130 74 210 62S340 50 400 66V100H0Z"/></svg>
    <div class="mj-tcard-top"><span class="mj-tcard-l">{{ label() }}</span>@if (live()) {<span class="mj-tcard-live"><i aria-hidden="true"></i>{{ live() }}</span>}<ng-content select="[tools]" /></div>
    <div class="mj-tcard-main">
      <div class="mj-tcard-fig">
        <b class="mj-tcard-n" [attr.data-fig]="fig() + '.turnout'"><span [mjLive]="num()" liveIntro></span>@if (figs().t !== null) {<small>{{ sign }}</small>}</b>
        <span class="mj-tcard-of"><svg mjPhIcon="ballot"></svg><span class="mj-sr">{{ said() }}</span><span aria-hidden="true"><span [attr.data-fig]="fig() + '.voted'" [mjLive]="part()" liveIntro></span> / <span [attr.data-fig]="fig() + '.registered'" [mjLive]="whole()" liveIntro></span></span></span>
      </div>
      <svg class="mj-tcard-ring" [mjLiveMarks]="share()" [marksDraw]="ring" [marksOf]="ticks" liveIntro viewBox="0 0 100 100" aria-hidden="true"><path class="off"/><path class="on"/><circle class="halo" cx="50" cy="50" r="27"/><rect class="phone" x="41.5" y="33" width="17" height="34" rx="3.5"/><rect class="scr" x="43.5" y="36" width="13" height="28" rx="1.5"/><path class="tick" d="M46.5 50.5l2.7 2.8 5-5.6"/>

    </svg>
    </div>
    @if (bar()) {<div class="mj-tcard-bar" aria-hidden="true"><i [mjLiveK]="share()" liveIntro></i></div>}
    @if (sexes(); as s) {<div class="mj-tcard-pair"><span class="m"><span mjGlyph="m"></span><span class="mj-tcard-sl">{{ 'phMen' | phT }}</span><b [attr.data-fig]="fig() + '.m'" [mjLive]="s.m" liveIntro></b></span><span class="f"><span mjGlyph="f"></span><span class="mj-tcard-sl">{{ 'phWomen' | phT }}</span><b [attr.data-fig]="fig() + '.f'" [mjLive]="s.f" liveIntro></b></span></div>}
    <ng-content select="[foot]" />
    @if (note()) {<p class="mj-tcard-note" [class.stale]="stale()" [attr.role]="stale() ? 'status' : null"><svg mjPhIcon="clock"></svg>{{ note() }}</p>}`,
})
export class TurnoutCardComponent {
  readonly label = input.required<string>();
  readonly figs = input.required<TurnoutFigs>();
  readonly fig = input.required<string>();
  readonly bar = input(false);
  readonly pair = input<{ m: number | null; f: number | null } | null>(null);
  readonly live = input('');
  readonly say = input('');
  readonly note = input('');
  readonly stale = input(false);
  protected readonly sign = pctSign();
  protected readonly share = computed(() => Math.max(0, Math.min(1, (this.figs().t ?? 0) / 100)));
  protected readonly ring = ringTicks;
  protected readonly ticks = TICKS;
  protected readonly num = computed(() => known(this.figs().t, pctNum));
  protected readonly part = computed(() => known(this.figs().part, fmt));
  protected readonly whole = computed(() => known(this.figs().whole, fmt));
  protected readonly said = computed(
    () => this.say() || ph('phVotedOf', { v: this.part(), r: this.whole() }),
  );
  protected readonly sexes = computed(() => {
    const p = this.pair();
    return p && { m: known(p.m, pct), f: known(p.f, pct) };
  });
}

const known = (v: number | null, write: (v: number) => string) => (v === null ? '—' : write(v));
