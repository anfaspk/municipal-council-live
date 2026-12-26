import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { GlideDirective } from '../../../shared/motion/glide.directive';
import { LiveMarksDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { DigitsPipe } from '../../../shared/ui/format.pipes';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhoneSegComponent } from '../../../shared/ui/phone/phone-seg.component';
import { CfIconComponent } from './cf-icon.component';
import { CfTPipe } from './cf-t.pipe';
import { SQUARES, SQUARES_BOX } from './count-list.model';
import { CountView } from './count.view';
import { CountPhoneView } from './phone.view';

@Component({
  selector: 'section[cfList]',
  imports: [
    CfIconComponent,
    CfTPipe,
    DigitsPipe,
    GlideDirective,
    LiveMarksDirective,
    LiveTextDirective,
    PhIconComponent,
    PhoneSegComponent,
  ],
  host: { class: 'cf-list' },
  template: `<h2 class="cf-list-h">{{ (nat() ? 'cfGovs' : 'cfWils') | cfT }}<span>{{ list.items().length | digits }}</span></h2>
    <div mjPhoneSeg look="chips" [label]="'cfFilterL' | cfT" [items]="list.filters()" [value]="list.filter()" (valueChange)="list.setFilter($event)"></div>
    <div mjPhoneSeg look="sort" [label]="'cfSortL' | cfT" [items]="list.sorts" [value]="list.sort()" (valueChange)="list.setSort($event)"></div>
    <ol class="cf-items" [mjGlide]="list.cards()" glideRise="cf-rise">
      @for (i of list.cards(); track i.id) {
        <li [attr.data-id]="(nat() ? 'g' : 'w') + i.id"><button type="button" class="cf-item" [attr.data-g]="nat() ? i.id : null" [attr.data-w]="nat() ? null : i.id" (click)="pick.emit(i.id)">
          <span class="cf-item-h"><span class="cf-item-r" [class.first]="i.rank === 1"><span class="mj-sr">{{ 'cfRankL' | cfT: { n: i.place } }}</span><span aria-hidden="true">{{ i.place }}</span></span><b class="cf-item-t">{{ i.name }}</b>@if (!i.unread) {<span [class]="'cf-pill cf-st ' + i.st"><i aria-hidden="true"></i>{{ i.word }}</span>}</span>
          <span class="cf-item-m">
            <span class="cf-item-n"><b [attr.data-fig]="nat() ? 'count.gov.' + i.id + '.counted' : null" [mjLive]="i.counted"></b><small [mjLive]="'cfOfCast' | cfT: { t: i.cast }"></small></span>
            <span class="cf-item-p"><svg [mjLiveMarks]="i.k" [marksDraw]="list.squares" [marksOf]="of" [attr.viewBox]="box" aria-hidden="true"><path class="off"/><path class="on"/></svg><b [attr.data-fig]="nat() ? 'count.gov.' + i.id + '.p' : null" [mjLive]="i.p"></b></span></span>
          <span class="cf-item-f"><span class="cf-item-s">
              @if (i.dots; as dots) {<span class="cf-item-dots" aria-hidden="true">@for (d of dots; track $index) {<i [class]="'cf-st ' + d"></i>}</span><small>{{ i.line }}</small>}
              @if (i.published) {<span class="cf-pill pub"><svg cfIcon="check"></svg>{{ 'cfPublished' | cfT }}</span>} @else if (i.ready) {<span class="cf-pill pub"><svg cfIcon="check"></svg>{{ 'cxResReady' | cfT }}</span>}
              @if (i.tie === 'drawn') {<span class="cf-pill">{{ 'cfDrawnTag' | cfT }}</span>}
              @if (i.open) {<span class="cf-pill tie"><i aria-hidden="true"></i>{{ 'cfF-tie' | cfT }}</span>}
              @if (i.seats && !i.published && !i.ready && !i.tie) {<small>{{ 'cxSeatsN' | cfT: { s: i.seats } }}</small>}</span>
            <span class="cf-open">{{ 'cfOpen' | cfT }}<svg mjPhIcon="go"></svg></span></span>
        </button></li>
      } @empty {<li class="cf-items-none">{{ 'cfNoneF' | cfT }}</li>}
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfListComponent {
  protected readonly list = inject(CountPhoneView);
  protected readonly nat = computed(() => this.view.place().k === 'nat');
  protected readonly box = SQUARES_BOX;
  protected readonly of = SQUARES;
  readonly pick = output<string>();
  private readonly view = inject(CountView);
}
