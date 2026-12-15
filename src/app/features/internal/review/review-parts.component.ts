import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { FmtPipe } from '../../../shared/ui/format.pipes';
import { PAGE_SIZES } from './review-address';
import { RvTPipe } from './review-strings';
import { ReviewStore } from './review.store';
import type { Kind } from './review.types';
import { ReviewView } from './review.view';


@Component({
  selector: '[rvSummary]',
  imports: [RvTPipe, FmtPipe],
  template: `@for (g of groups(); track g.key) {
    <dl class="rv-sum" [attr.data-fig]="'review.' + g.key">
      <dt class="rv-sum-h">{{ g.key === 'all' ? ('rvAll' | rvT) : ('rvView' | rvT) }}</dt>
      <dd class="rv-sum-v">
        <span class="rv-sum-l">{{ 'rvTotal' | rvT }}</span>
        <b data-n="total">{{ g.c.total | fmt }}</b>
      </dd>
      <dd class="rv-sum-v yes">
        <span class="rv-sum-l">{{ 'rvApproved' | rvT }}</span>
        <b data-n="approved">{{ g.c.approved | fmt }}</b>
      </dd>
      <dd class="rv-sum-v no">
        <span class="rv-sum-l">{{ 'rvNotApproved' | rvT }}</span>
        <b data-n="notApproved">{{ g.c.notApproved | fmt }}</b>
      </dd>
    </dl>
  }`,
  host: { class: 'rv-sums' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryComponent {
  readonly rvSummary = input.required<Kind>();
  private readonly view = inject(ReviewView);
  protected readonly groups = computed(() => [
    { key: 'all', c: this.view.whole()[this.rvSummary()] },
    { key: 'view', c: this.view.filtered()[this.rvSummary()] },
  ]);
}

@Component({
  selector: '[rvActions]',
  imports: [RvTPipe],
  template: `<p class="rv-selcount" aria-live="polite">
      <span>{{ 'rvSelected' | rvT: { n: selected().size } }}</span>
      @if (hidden()) {
        <span class="rv-hidden">{{ 'rvHidden' | rvT: { n: hidden() } }}</span>
      }
    </p>
    <button class="mj-btn rv-selall" type="button" [disabled]="busy() || !ids().length" (click)="store.select(rvActions(), ids())">
      {{ 'rvSelectAll' | rvT: { n: ids().length } }}
    </button>
    <button class="mj-btn rv-selnone" type="button" [disabled]="busy() || !selected().size" (click)="store.clear(rvActions())">
      {{ 'rvClearSel' | rvT }}
    </button>
    <span class="rv-gap"></span>
    @if (busy()) {
      <span class="rv-note" role="status">{{ 'rvBusy' | rvT }}</span>
    }
    <button class="mj-btn rv-approve" type="button" [disabled]="busy() || !selected().size" (click)="ask(true)">
      {{ 'rvApprove' | rvT }}
    </button>
    <button class="mj-btn rv-disapprove" type="button" [disabled]="busy() || !selected().size" (click)="ask(false)">
      {{ 'rvDisapprove' | rvT }}
    </button>`,
  host: { class: 'rv-actions' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionsComponent {
  readonly rvActions = input.required<Kind>();
  protected readonly store = inject(ReviewStore);
  private readonly view = inject(ReviewView);
  protected readonly busy = this.store.busy;
  protected readonly selected = computed(() => this.store.tab(this.rvActions()).selected());
  protected readonly ids = computed(() => this.view.filteredIds()[this.rvActions()]);
  protected readonly hidden = computed(() => {
    const shown = new Set(this.ids());
    let n = 0;
    for (const id of this.selected()) if (!shown.has(id)) n++;
    return n;
  });
  protected ask(isActive: boolean): void {
    this.view.ask.set({ kind: this.rvActions(), ids: [...this.selected()], isActive });
  }
}

@Component({
  selector: '[rvPager]',
  imports: [RvTPipe],
  template: `<button class="mj-btn rv-prev" type="button" [disabled]="at().page <= 1" (click)="go(at().page - 1)">
      {{ 'rvPrev' | rvT }}
    </button>
    <span class="rv-pageof">{{ 'rvPage' | rvT: { p: at().page, n: at().pages } }}</span>
    <button class="mj-btn rv-next" type="button" [disabled]="at().page >= at().pages" (click)="go(at().page + 1)">
      {{ 'rvNext' | rvT }}
    </button>
    <label class="rv-label rv-size">
      <span>{{ 'rvPageSize' | rvT }}</span>
      <select class="rv-input" (change)="size($event)">
        @for (s of sizes; track s) {
          <option [value]="s" [selected]="s === pageSize()">{{ s }}</option>
        }
      </select>
    </label>`,
  host: { class: 'rv-pager' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagerComponent {
  readonly rvPager = input.required<Kind>();
  private readonly view = inject(ReviewView);
  protected readonly sizes = PAGE_SIZES;
  protected readonly at = computed(() =>
    this.rvPager() === 'candidates' ? this.view.cPage() : this.view.vPage(),
  );
  protected readonly pageSize = computed(() =>
    this.rvPager() === 'candidates' ? this.view.cand().size : this.view.vill().size,
  );
  protected go(p: number): void {
    this.view.setPage(this.rvPager(), p);
  }
  protected size(e: Event): void {
    this.view.setPage(this.rvPager(), 1, Number((e.target as HTMLSelectElement).value));
  }
}

@Component({
  selector: 'th[rvSort]',
  imports: [RvTPipe],
  template: `<button class="rv-sort" type="button" (click)="view.sortBy(kind(), rvSort())">
    {{ label() | rvT }}<span class="rv-sort-i" aria-hidden="true">{{
      dir() === 'ascending' ? '▲' : dir() === 'descending' ? '▼' : ''
    }}</span>
  </button>`,
  host: { scope: 'col', '[attr.aria-sort]': 'dir()' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SortHeadComponent {
  readonly rvSort = input.required<string>();
  readonly kind = input.required<Kind>();
  readonly label = input.required<string>();
  protected readonly view = inject(ReviewView);
  protected readonly dir = computed(() => {
    const s = this.kind() === 'candidates' ? this.view.cand().sort : this.view.vill().sort;
    return s.key !== this.rvSort() ? 'none' : s.desc ? 'descending' : 'ascending';
  });
}

@Component({
  selector: '[rvPhoto]',
  imports: [RvTPipe],
  template: `@if (rvPhoto(); as src) {
      @if (failed() !== src) {
        <img
          class="rv-img"
          [src]="src"
          [alt]="alt()"
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          (error)="failed.set(src)"
        />
      } @else {
        <span class="rv-miss" data-photo="missing">{{ 'rvPhotoMissing' | rvT }}</span>
      }
    } @else {
      <span class="rv-miss" [attr.data-photo]="none()">{{ (none() === 'noguid' ? 'rvPhotoNoGuid' : 'rvPhotoNoUrl') | rvT }}</span>
    }`,
  host: { class: 'rv-photo' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoComponent {
  readonly rvPhoto = input.required<string | null>();
  readonly alt = input('');
  readonly none = input<'noguid' | 'nourl'>('nourl');
  protected readonly failed = signal<string | null>(null);
}
