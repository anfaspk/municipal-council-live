import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import { sharePct } from '../../../domain/format';
import type { WWil } from '../../../domain/winners/winners';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhoneSegComponent } from '../../../shared/ui/phone/phone-seg.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { CandidatePhotoComponent } from '../../../shared/ui/photo/candidate-photo.component';
import { WinnersMemo } from '../winners-memo';
import { WfIconComponent } from './wf-icon.component';
import { wf } from './wf-strings';
import { WfTPipe } from './wf-t.pipe';
import { figure } from './wf-winner.component';
import { matchResults, placeKey, RESULT_FILTERS, type ResultFilter } from './winners-flow.model';

@Component({
  selector: 'section[wfResults]',
  imports: [
    CandidatePhotoComponent,
    PhIconComponent,
    PhoneSegComponent,
    SectionHeadComponent,
    WfIconComponent,
    WfTPipe,
  ],
  host: { class: 'wf-results' },
  template: `<div mjSecHead icon="rows" [heading]="'wfResults' | wfT">
      <button type="button" class="wf-tool" [class.on]="finding()" [attr.aria-label]="'wfFind' | wfT" [attr.aria-expanded]="finding()" (click)="find()"><svg mjPhIcon="search"></svg></button>
      <button type="button" class="wf-tool" [class.on]="filtering()" [attr.aria-label]="'wfFilter' | wfT" [attr.aria-expanded]="filtering()" (click)="filter()"><svg mjPhIcon="funnel"></svg></button></div>
    <p class="wf-line" [class.stale]="stale()"><span>{{ 'wnAnnounced' | wfT: tally() }}</span>@if (stamp()) {<span [attr.role]="stale() ? 'status' : null">{{ stamp() }}</span>}</p>
    @if (finding()) {<label class="wf-find"><svg mjPhIcon="search"></svg><input #q type="search" inputmode="search" enterkeyhint="search" autocomplete="off" [placeholder]="'wfFindL' | wfT" [attr.aria-label]="'wfFindL' | wfT" [value]="text()" (input)="text.set(value($event))" (keydown.escape)="clear($event)">@if (text()) {<button type="button" class="wf-clear" [attr.aria-label]="'wfClear' | wfT" (click)="text.set('')"><svg wfIcon="close"></svg></button>}</label>}
    @if (filtering()) {<div mjPhoneSeg [label]="'wfFilter' | wfT" [items]="filters" [value]="by()" (valueChange)="set($event)"></div>}
    <ol class="wf-wils">
      @for (w of shown(); track w.id) {
        <li><button type="button" class="wf-wil" [class.on]="w.id === cur()" [attr.aria-current]="w.id === cur() ? 'true' : null" [attr.data-w]="w.id" (click)="choose.emit(w.id)">
          <span class="wf-wil-h"><svg mjPhIcon="pin"></svg><b>{{ w.name }}</b>@if (ties().has(w.id)) {<span class="wf-tie"><i aria-hidden="true"></i>{{ 'wnTie' | wfT }}</span>}@if (w.seats) {<small>{{ 'wfSeats' | wfT: { n: w.seats } }}</small>}@if (w.published) {<span class="wf-pub"><svg wfIcon="check"></svg>{{ 'wfPub' | wfT }}</span>} @else if (!w.unread) {<span class="wf-pub not">{{ 'wnPendingShort' | wfT }}</span>}</span>
          @for (c of w.winners; track c.id) {
            <span class="wf-win" [class.first]="c.pos === 1"><span class="wf-av" mjPhoto [pics]="c.pics" [ini]="c.ini"></span>
              <span class="wf-win-m"><b lang="ar">{{ c.name }}</b><span class="wf-tags"><span class="wf-won"><b><svg wfIcon="check"></svg>{{ 'wfWon' | wfT }}</b></span><span class="wf-tag" [class.first]="c.pos === 1">{{ place(c.pos) | wfT: { n: c.pos } }}</span>@if (c.pos === 1) {<svg class="cup" wfIcon="cup"></svg>}</span></span>
              <span class="wf-win-v"><b>{{ num(c.votes) }}</b><small>{{ 'wnVotes' | wfT }}</small><small>{{ pct(c.share) }}</small></span></span>
          }
        </button></li>
      }
    </ol>
    @if (!shown().length) {<p class="wf-none" role="status">{{ 'wfNone' | wfT }}</p>}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WfResultsComponent {
  readonly wils = input.required<readonly WWil[]>();
  readonly cur = input<number | null>(null);
  readonly ties = input<ReadonlyMap<number, boolean>>(new Map());
  readonly tally = input.required<{ done: number; all: number }>();
  readonly stamp = input('');
  readonly stale = input(false);
  readonly choose = output<number>();

  private readonly memo = inject(WinnersMemo);
  protected readonly text = signal(this.memo.q);
  protected readonly by = signal<ResultFilter>(this.memo.by);
  protected readonly finding = signal(!!this.memo.q);
  protected readonly filtering = signal(this.memo.by !== 'all');
  protected readonly filters = RESULT_FILTERS.map((v) => ({ v, label: wf('wfF-' + v) }));
  protected readonly shown = computed(() => matchResults(this.wils(), this.text(), this.by()));
  protected readonly place = placeKey;
  protected readonly num = figure;
  protected readonly pct = sharePct;
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('q');
  private focusDue = false;

  constructor() {
    effect(() => {
      [this.memo.q, this.memo.by] = [this.text(), this.by()];
    });
    effect(() => {
      const el = this.field()?.nativeElement;
      if (!el || !this.focusDue) return;
      this.focusDue = false;
      untracked(() => el.focus());
    });
  }

  protected find(): void {
    const on = !this.finding();
    this.focusDue = on;
    this.finding.set(on);
    if (!on) this.text.set('');
  }
  protected filter(): void {
    const on = !this.filtering();
    this.filtering.set(on);
    if (!on) this.by.set('all');
  }
  protected set(v: string): void {
    this.by.set(v as ResultFilter);
  }
  protected value(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
  protected clear(e: Event): void {
    e.preventDefault();
    e.stopPropagation();
    if (this.text()) this.text.set('');
    else this.find();
  }
}
