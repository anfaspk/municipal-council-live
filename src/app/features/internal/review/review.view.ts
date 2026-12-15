import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { LangState } from '../../../core/i18n/lang.state';
import { readAddress, writeAddress, type View } from './review-address';
import {
  ageOptions,
  candidateGaps,
  countsOf,
  filterCandidates,
  filterVillages,
  govOptions,
  idOf,
  pageOf,
  qualOptions,
  sexOptions,
  sortCandidates,
  sortVillages,
  villageLookupGaps,
  villageOrderGaps,
  wilOptions,
  NO_CANDIDATE_FILTER,
  NO_VILLAGE_FILTER,
} from './review.model';
import { ReviewStore } from './review.store';
import type {
  CandidateFilter,
  CandidateReview,
  CandidateSortKey,
  Kind,
  VillageFilter,
  VillageReview,
  VillageSortKey,
} from './review.types';

@Injectable({ providedIn: 'root' })
export class ReviewView {
  private readonly store = inject(ReviewStore);
  readonly lang = inject(LangState).lang;
  private readonly start = readAddress(location.search);
  readonly tab = signal<Kind>(this.start.tab);
  readonly cand = signal<View<CandidateFilter, CandidateSortKey>>(this.start.cand);
  readonly vill = signal<View<VillageFilter, VillageSortKey>>(this.start.vill);
  readonly open = signal<{ kind: Kind; id: number } | null>(null);
  readonly ask = signal<{ kind: Kind; ids: readonly number[]; isActive: boolean } | null>(null);

  private readonly cRows = computed(
    () => (this.store.candidates.rows() ?? []) as readonly CandidateReview[],
  );
  readonly cFiltered = computed(() => filterCandidates(this.cRows(), this.cand().filter));
  readonly cSorted = computed(() =>
    sortCandidates(this.cFiltered(), this.cand().sort, this.lang()),
  );
  readonly cPage = computed(() => pageOf(this.cSorted(), this.cand().page, this.cand().size));
  readonly cOptions = computed(() => {
    const rows = this.cRows();
    return {
      gov: govOptions(rows),
      wil: wilOptions(rows, this.cand().filter.gov),
      sex: sexOptions(rows),
      qual: qualOptions(rows),
      age: ageOptions(rows),
    };
  });
  readonly cGaps = computed(
    () => new Map(this.cRows().map((r) => [r.candidateId, candidateGaps(r)])),
  );

  private readonly vRows = computed(
    () => (this.store.villages.rows() ?? []) as readonly VillageReview[],
  );
  readonly vFiltered = computed(() => filterVillages(this.vRows(), this.vill().filter));
  readonly vSorted = computed(() => sortVillages(this.vFiltered(), this.vill().sort, this.lang()));
  readonly vPage = computed(() => pageOf(this.vSorted(), this.vill().page, this.vill().size));
  readonly vOptions = computed(() => {
    const rows = this.vRows();
    return { gov: govOptions(rows), wil: wilOptions(rows, this.vill().filter.gov) };
  });
  readonly vGaps = computed(() => {
    const order = villageOrderGaps(this.vRows());
    return new Map(
      this.vRows().map((r) => [
        r.villageId,
        [...villageLookupGaps(r), ...(order.get(r.villageId) ?? [])],
      ]),
    );
  });

  readonly whole = computed(() => ({
    candidates: countsOf(this.cRows()),
    villages: countsOf(this.vRows()),
  }));
  readonly filtered = computed(() => ({
    candidates: countsOf(this.cFiltered()),
    villages: countsOf(this.vFiltered()),
  }));
  readonly filteredIds = computed(() => ({
    candidates: this.cFiltered().map(idOf),
    villages: this.vFiltered().map(idOf),
  }));

  constructor() {
    effect(() => {
      const tab = this.tab(),
        v = tab === 'candidates' ? this.cand() : this.vill();
      const page = tab === 'candidates' ? this.cPage().page : this.vPage().page;
      const q = writeAddress(tab, { ...v, page }, this.lang());
      if (q !== location.search)
        history.replaceState(history.state, '', location.pathname + q + location.hash);
    });
  }

  setCand(patch: Partial<CandidateFilter>): void {
    this.cand.update((v) => ({ ...v, filter: { ...v.filter, ...patch }, page: 1 }));
  }
  setVill(patch: Partial<VillageFilter>): void {
    this.vill.update((v) => ({ ...v, filter: { ...v.filter, ...patch }, page: 1 }));
  }
  clearFilters(kind: Kind): void {
    if (kind === 'candidates')
      this.cand.update((v) => ({ ...v, filter: NO_CANDIDATE_FILTER, page: 1 }));
    else this.vill.update((v) => ({ ...v, filter: NO_VILLAGE_FILTER, page: 1 }));
  }
  sortBy(kind: Kind, key: string | null): void {
    const next = <K extends string>(s: { key: K | null; desc: boolean }) =>
      key === null
        ? { key: null, desc: false }
        : { key: key as K, desc: s.key === key ? !s.desc : false };
    if (kind === 'candidates') this.cand.update((v) => ({ ...v, sort: next(v.sort), page: 1 }));
    else this.vill.update((v) => ({ ...v, sort: next(v.sort), page: 1 }));
  }
  setPage(kind: Kind, page: number, size?: number): void {
    const up = <V extends { page: number; size: number }>(v: V): V =>
      size === undefined ? { ...v, page } : { ...v, page: 1, size };
    if (kind === 'candidates') this.cand.update(up);
    else this.vill.update(up);
  }
}
