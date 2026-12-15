import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { DigitsPipe } from '../../../shared/ui/format.pipes';
import {
  ActionsComponent,
  PagerComponent,
  PhotoComponent,
  SortHeadComponent,
  SummaryComponent,
} from './review-parts.component';
import { RvTPipe } from './review-strings';
import { photoState, pick } from './review.model';
import { ReviewStore } from './review.store';
import type { CandidateFilter, CandidateReview, Option } from './review.types';
import { ReviewView } from './review.view';

@Component({
  selector: '[rvCandidates]',
  imports: [
    RvTPipe,
    DigitsPipe,
    SummaryComponent,
    ActionsComponent,
    PagerComponent,
    SortHeadComponent,
    PhotoComponent,
  ],
  templateUrl: './candidates.component.html',
  host: { class: 'rv-tabbody' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CandidatesComponent {
  protected readonly view = inject(ReviewView);
  protected readonly store = inject(ReviewStore);
  protected readonly f = computed(() => this.view.cand().filter);
  protected readonly opts = this.view.cOptions;
  protected readonly rows = computed(() => this.view.cPage().rows);
  protected readonly selected = this.store.candidates.selected;
  protected readonly lang = this.view.lang;
  protected readonly photoState = photoState;

  protected name(o: Option): string | null {
    return pick(o.ar, o.en, this.lang());
  }
  protected wil(r: CandidateReview): string | null {
    return pick(r.wilayatNameAr, r.wilayatNameEn, this.lang());
  }
  protected gaps(r: CandidateReview): readonly string[] {
    return this.view.cGaps().get(r.candidateId) ?? [];
  }
  protected num(e: Event): number | null {
    const v = (e.target as HTMLSelectElement).value;
    return v === '' ? null : Number(v);
  }
  protected str<T extends string>(e: Event): T {
    return (e.target as HTMLSelectElement | HTMLInputElement).value as T;
  }
  protected set(patch: Partial<CandidateFilter>): void {
    this.view.setCand(patch);
  }
  protected setGov(e: Event): void {
    this.view.setCand({ gov: this.num(e), wil: null });
  }
  protected toggle(id: number, e: Event): void {
    this.store.toggle('candidates', id, (e.target as HTMLInputElement).checked);
  }
  protected openRow(id: number): void {
    this.view.open.set({ kind: 'candidates', id });
  }
}
