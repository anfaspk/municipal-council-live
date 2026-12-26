import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { resultOf } from '../../../domain/count/result';
import { name } from '../../../domain/format';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { NamePipe } from '../../../shared/ui/format.pipes';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { CfBoardComponent } from './cf-board.component';
import { CfTPipe } from './cf-t.pipe';
import { CfTieComponent } from './cf-tie.component';
import { FILTER_OF } from './count-list.model';
import { CountView } from './count.view';

@Component({
  selector: 'section[cfPlace]',
  imports: [CfBoardComponent, CfTieComponent, CfTPipe, GlyphComponent, LiveTextDirective, NamePipe],
  host: { class: 'cf-place' },
  template: `@if (view.wil(); as w) {
    @let h = view.head()!;
    <div class="cf-place-c">
      <header class="cf-place-h"><p>{{ 'cfWilOf' | cfT: { g: gov() } }}</p><h2>{{ w | name }}</h2>
        <div class="cf-place-t">@if (!h.unread) {<span [class]="'cf-pill cf-st ' + h.st"><i aria-hidden="true"></i>{{ 'cfF-' + of[h.st] | cfT }}</span>}@if (w.published) {<span class="cf-pill pub">{{ 'cfPublished' | cfT }}</span>} @else if (step() === 'ready') {<span class="cf-pill pub">{{ 'cxResReady' | cfT }}</span>}@if (h.seats) {<span class="cf-pill">{{ 'cxSeatsN' | cfT: { s: h.seats } }}</span>}@if (h.cands) {<span class="cf-pill">{{ 'cCandCount' | cfT: { n: h.cands } }}</span>}</div></header>
      <dl class="cf-place-f">
        <div><dt>{{ 'cCountedW' | cfT }}</dt><dd><b [mjLive]="h.counted"></b><small [mjLive]="h.cP"></small></dd></div>
        <div><dt>{{ 'cxUncountedW' | cfT }}</dt><dd><b [attr.data-fig]="'count.wil.' + w.id + '.left'" [mjLive]="h.left"></b><small [mjLive]="'cOfCast' | cfT: { v: h.cast }"></small></dd></div>
        <div class="m"><dt><span mjGlyph="m"></span>{{ 'cfVotedM' | cfT }}</dt><dd><b [attr.data-fig]="'count.wil.' + w.id + '.m'" [mjLive]="h.m"></b><small [mjLive]="h.mP"></small></dd></div>
        <div class="f"><dt><span mjGlyph="f"></span>{{ 'cfVotedF' | cfT }}</dt><dd><b [attr.data-fig]="'count.wil.' + w.id + '.f'" [mjLive]="h.f"></b><small [mjLive]="h.fP"></small></dd></div>
      </dl></div>
    <div cfTie (draw)="draw.emit()"></div>
    @if (view.board(); as b) {
      <div [cfBoard]="b" [tie]="view.tie()?.state === 'open'" [drawWins]="view.drawWins()" [nota]="w.detail && w.counted > 0 ? { v: w.nota, p: w.notaP } : null"></div>
    } @else {
      <p class="cf-wait">{{ (w.st === 'await' && !w.unread ? 'cAwaitBox' : 'cxdLoadingC') | cfT }}</p>
    }
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfPlaceComponent {
  protected readonly view = inject(CountView);
  readonly draw = output<void>();
  protected readonly of = FILTER_OF;
  protected readonly step = computed(() => {
    const w = this.view.wil();
    return w && resultOf(w);
  });
  protected readonly gov = computed(() => name(this.view.gov()));
}
