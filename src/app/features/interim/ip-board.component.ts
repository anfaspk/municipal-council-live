import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import type { IWil } from '../../domain/interim/interim';
import { GlideDirective } from '../../shared/motion/glide.directive';
import { LiveKDirective, LiveTextDirective } from '../../shared/motion/live.directive';
import { DigitsPipe, FmtPipe, SharePipe } from '../../shared/ui/format.pipes';
import { CandidatePhotoComponent } from '../../shared/ui/photo/candidate-photo.component';
import { ipBoard } from './interim-phone.model';
import { IpTPipe } from './ip-t.pipe';

@Component({
  selector: 'section[ipBoard]',
  imports: [
    CandidatePhotoComponent,
    DigitsPipe,
    FmtPipe,
    GlideDirective,
    IpTPipe,
    LiveKDirective,
    LiveTextDirective,
    SharePipe,
  ],
  host: { class: 'ip-card' },
  template: `@let r = wil(); @let b = board();
    <header class="ip-h"><h2>{{ r.name }}</h2>@if (r.votes !== null) {<p [attr.data-fig]="'int.wil.' + r.id + '.votes'" [mjLive]="'ipVotes' | ipT: { n: r.votes }"></p>}
      <p class="ip-tags">@if (r.seats) {<span>{{ 'ipSeats' | ipT: { n: r.seats } }}</span>}<span>{{ 'ipCands' | ipT: { n: r.candCount } }}</span></p></header>
    @if (b.tied) {<p class="ip-tied">{{ 'ipTied' | ipT }}</p>}
    @if (b.rows.length || b.other) {
      <ol class="ip-list" [mjGlide]="b.rows" glideRise="ip-rise" [attr.aria-label]="'ipList' | ipT">
        @for (x of b.rows; track x.c.id) {
          <li class="ip-row" [attr.data-id]="x.c.id" [class.lead]="x.seat !== null"><span class="ip-pos">{{ x.c.pos | digits }}</span><span class="ip-av" mjPhoto [pics]="x.c.pics" [ini]="x.c.ini"></span>
            <span class="ip-who"><b data-api lang="ar">{{ x.c.name }}</b>@if (x.seat !== null) {<em>{{ (r.seats === 1 ? 'ipLead' : 'ipSeat') | ipT: { n: x.seat } }}</em>}<span class="ip-bar" aria-hidden="true"><i [mjLiveK]="x.w"></i></span></span>
            <span class="ip-v"><b [attr.data-fig]="'int.' + x.c.id + '.votes'" [mjLive]="x.c.v | fmt"></b><small [attr.data-fig]="'int.' + x.c.id + '.share'"><bdi [mjLive]="x.c.vP | share"></bdi></small></span></li>
        }
        @if (b.other; as o) {
          <li class="ip-row other"><span class="ip-pos"></span><span class="ip-who"><b>{{ 'ipOther' | ipT }}</b></span><span class="ip-v"><b [attr.data-fig]="'int.wil.' + r.id + '.nota'" [mjLive]="o.v | fmt"></b><small><bdi [mjLive]="o.p | share"></bdi></small></span></li>
        }
      </ol>
    }
    @if (!b.rows.length) {<p class="ip-none">{{ 'ipEmpty' | ipT }}</p>}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IpBoardComponent {
  readonly wil = input.required<IWil>({ alias: 'ipBoard' });
  protected readonly board = computed(() => ipBoard(this.wil()));
}
