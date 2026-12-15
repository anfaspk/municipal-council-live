import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { digits } from '../../../domain/format';
import { PhotoComponent } from './review-parts.component';
import { candidateFields, villageFields, type Field } from './review-fields';
import { rvT, RvTPipe } from './review-strings';
import { photoState } from './review.model';
import { ReviewStore } from './review.store';
import type { CandidateReview, VillageReview } from './review.types';
import { ReviewView } from './review.view';

interface Shown {
  text: string;
  cls: string;
  dir: 'ltr' | 'auto' | null;
}

@Component({
  selector: 'dialog[rvDetail]',
  imports: [RvTPipe, PhotoComponent],
  templateUrl: './detail.component.html',
  host: {
    class: 'rv-dlg rv-detail',
    'aria-labelledby': 'rv-detail-h',
    '(close)': 'view.open.set(null)',
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailComponent {
  protected readonly view = inject(ReviewView);
  protected readonly store = inject(ReviewStore);
  private readonly dlg: HTMLDialogElement = inject(ElementRef).nativeElement;

  protected readonly cand = computed<CandidateReview | null>(() => {
    const o = this.view.open();
    if (o?.kind !== 'candidates') return null;
    return (this.store.candidates.rows() ?? []).find((r) => r.candidateId === o.id) ?? null;
  });
  protected readonly vill = computed<VillageReview | null>(() => {
    const o = this.view.open();
    if (o?.kind !== 'villages') return null;
    return (this.store.villages.rows() ?? []).find((r) => r.villageId === o.id) ?? null;
  });
  protected readonly fields = computed<Field[]>(() => {
    const c = this.cand(),
      v = this.vill();
    if (c) return candidateFields(c, this.view.cGaps().get(c.candidateId) ?? []);
    if (v) return villageFields(v, this.view.vGaps().get(v.villageId) ?? []);
    return [];
  });
  protected readonly photoState = photoState;

  constructor() {
    effect(() => {
      const on = this.cand() !== null || this.vill() !== null;
      if (on && !this.dlg.open) this.dlg.showModal();
      else if (!on && this.dlg.open) this.dlg.close();
    });
  }

  protected shown(f: Field): Shown {
    const v = f.value;
    if (v === null) return { text: rvT('rvNotSet'), cls: 'rv-unset', dir: null };
    if (typeof v === 'boolean') return { text: rvT(v ? 'rvYes' : 'rvNo'), cls: '', dir: null };
    if (v === '') return { text: rvT('rvEmptyText'), cls: 'rv-unset', dir: null };
    if (f.raw) return { text: String(v), cls: 'rv-raw', dir: 'ltr' };
    if (typeof v === 'number') return { text: digits(v), cls: 'rv-n', dir: null };
    return { text: v, cls: '', dir: 'auto' };
  }
  protected flagText(f: Field): string {
    return rvT(this.vill() && f.key.endsWith('SortingOrder') ? 'rvOrderGap' : 'rvGaps');
  }

  protected ask(isActive: boolean): void {
    const o = this.view.open();
    if (o) this.view.ask.set({ kind: o.kind, ids: [o.id], isActive });
  }
}
