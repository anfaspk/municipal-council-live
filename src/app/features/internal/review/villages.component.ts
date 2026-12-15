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
  SortHeadComponent,
  SummaryComponent,
} from './review-parts.component';
import { RvTPipe } from './review-strings';
import { pick } from './review.model';
import { ReviewStore } from './review.store';
import type { Option, VillageFilter, VillageReview } from './review.types';
import { ReviewView } from './review.view';

@Component({
  selector: '[rvVillages]',
  imports: [
    RvTPipe,
    DigitsPipe,
    SummaryComponent,
    ActionsComponent,
    PagerComponent,
    SortHeadComponent,
  ],
  templateUrl: './villages.component.html',
  host: { class: 'rv-tabbody' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VillagesComponent {
  protected readonly view = inject(ReviewView);
  protected readonly store = inject(ReviewStore);
  protected readonly f = computed(() => this.view.vill().filter);
  protected readonly opts = this.view.vOptions;
  protected readonly rows = computed(() => this.view.vPage().rows);
  protected readonly selected = this.store.villages.selected;
  protected readonly lang = this.view.lang;

  protected name(o: Option): string | null {
    return pick(o.ar, o.en, this.lang());
  }
  protected wil(r: VillageReview): string | null {
    return pick(r.wilayatNameAr, r.wilayatNameEn, this.lang());
  }
  protected gaps(r: VillageReview): readonly string[] {
    return this.view.vGaps().get(r.villageId) ?? [];
  }
  protected num(e: Event): number | null {
    const v = (e.target as HTMLSelectElement).value;
    return v === '' ? null : Number(v);
  }
  protected str<T extends string>(e: Event): T {
    return (e.target as HTMLSelectElement | HTMLInputElement).value as T;
  }
  protected set(patch: Partial<VillageFilter>): void {
    this.view.setVill(patch);
  }
  protected setGov(e: Event): void {
    this.view.setVill({ gov: this.num(e), wil: null });
  }
  protected toggle(id: number, e: Event): void {
    this.store.toggle('villages', id, (e.target as HTMLInputElement).checked);
  }
  protected openRow(id: number): void {
    this.view.open.set({ kind: 'villages', id });
  }
}
