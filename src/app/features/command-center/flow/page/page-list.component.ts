import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, pct } from '../../../../domain/format';
import type { RankRow } from '../../detail/charts/ranked.model';
import { FlIconComponent } from '../fl-icon.component';

import { fp } from './page-strings';
import { DigitsPipe } from '../../../../shared/ui/format.pipes';

@Component({
  selector: 'ol[flPgList]',
  imports: [FlIconComponent, DigitsPipe],
  host: { class: 'fl-list fl-pg-list' },
  template: `@for (r of view(); track r.id) {<li><button type="button" class="fl-row" (click)="pick.emit(r.id)">
      <span class="fl-rank" [class]="r.band">{{ r.rank | digits }}</span>
      <span class="fl-row-main"><b>{{ r.name }}</b><span class="fl-track" aria-hidden="true"><span class="fl-fill" [class]="r.band" [style.--k]="r.k"></span></span></span>
      <span class="fl-row-end"><b class="fl-ink" [class]="r.band">{{ r.pct }}</b><small>{{ r.votes }}</small></span>
      <svg class="fl-go" flIcon="back"></svg></button></li>}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageListComponent {
  readonly rows = input.required<readonly RankRow<number>[]>();
  readonly pick = output<number>();
  protected readonly view = computed(() =>
    this.rows().map((r) => {
      return { ...r, pct: pct(r.t), votes: fp('flVoteN', { n: fmt(r.voted) }) };
    }),
  );
}
