import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { glideRows } from '../../../shared/motion/glide.directive';
import { LiveArcDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PsTPipe } from './ps-t.pipe';
import type { ListLine } from './stats-cards';

@Component({
  selector: 'ol[psList]',
  imports: [LiveArcDirective, LiveTextDirective, PhIconComponent, PsTPipe],
  host: { class: 'ps-list' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (r of rows(); track r.id) {<li [attr.data-id]="r.key"><button type="button" class="ps-line" (click)="pick.emit(r.id)">
    <span class="ps-rank" [class]="'n' + (r.n > 3 ? 0 : r.n)"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="43"/>@if (r.k > 0) {<circle class="arc" cx="50" cy="50" r="43" pathLength="100" [mjLiveArc]="r.k" transform="rotate(-90 50 50)"/>}</svg><b aria-hidden="true">{{ r.rank }}</b>@if (r.n) {<span class="mj-sr">{{ 'psRank' | psT: { n: r.rank } }}</span>}</span>
    <span class="ps-line-t"><span>{{ r.name }}</span><span class="ps-line-n"><b [attr.data-fig]="r.figs[0]" [mjLive]="r.big"></b> <small [attr.data-fig]="r.figs[1]" [mjLive]="r.small"></small></span></span>
    <svg mjPhIcon="go"></svg></button></li>}`,
})
export class PsListComponent {
  readonly rows = input.required<readonly ListLine[]>();
  readonly moves = input(true);
  readonly pick = output<number>();

  constructor() {
    glideRows(
      () => (this.moves() ? this.rows() : null),
      () => 'ps-rise',
    );
  }
}
