import { computed, inject, Injectable, signal } from '@angular/core';
import { CountStore } from '../../../data/count.store';
import { countGov } from '../../../domain/count/count';
import { digits } from '../../../domain/format';
import { dirOf } from '../../../domain/locale';
import type { PhoneSegItem } from '../../../shared/ui/phone/phone-seg.component';
import type { TurnoutFigs } from '../../../shared/ui/phone/turnout.model';
import { cf } from './cf-strings';
import {
  type CountItem,
  dotCounts,
  FILTER_OF,
  filterCounts,
  FILTERS,
  govItems,
  listed,
  type ListFilter,
  type ListSort,
  SORTS,
  squares,
  wilItems,
} from './count-list.model';
import { figures } from './count-flow.model';
import { CountView } from './count.view';

@Injectable({ providedIn: 'root' })
export class CountListMemo {
  readonly sort = signal<ListSort>('order');
  readonly nat = signal<ListFilter>('all');
  readonly gov = signal<{ gid: string; f: ListFilter }>({ gid: '', f: 'all' });
}

export type PhoneSheet = 'map' | 'tour' | 'updates';
export const SHEET_TITLE = {
  map: 'cfMapT',
  tour: 'cfWalk',
  updates: 'cfAct',
} as const satisfies Record<PhoneSheet, string>;

@Injectable()
export class CountPhoneView {
  private readonly view = inject(CountView);
  private readonly store = inject(CountStore);
  private readonly memo = inject(CountListMemo);
  private readonly rtl = dirOf() === 'rtl';

  private readonly gid = computed(() => {
    const p = this.view.place();
    return p.k === 'nat' ? null : p.gid;
  });
  readonly items = computed((): CountItem[] => {
    const gid = this.gid();
    return gid === null ? govItems(this.store.govs) : wilItems(this.store.gov(gid)?.wil ?? []);
  });
  readonly card = computed(() => {
    const g = this.view.gov(),
      w = this.view.wil(),
      f = w ? { ...w, known: !w.unread } : g ? countGov(g) : this.store.national(),
      figs: TurnoutFigs = f.known
        ? { t: f.cast ? (f.counted / f.cast) * 100 : 0, part: f.counted, whole: f.cast }
        : { t: null, part: null, whole: null },
      own = figures(f);
    return {
      fig: w ? 'count.wil.' + w.id : g ? 'count.gov.' + g.id : 'count.nat',
      figs,
      say: cf('cfSay', { c: own.counted, t: own.cast }),
    };
  });
  readonly progress = computed(() => {
    const l = this.items();
    if (!l.length || l.some((i) => i.unread)) return '';
    const { d } = dotCounts(l.map((i) => i.st));
    return cf(this.gid() === null ? 'cfGovsDone' : 'cfWilsDone', {
      d,
      n: l.length,
      l: l.length - d,
    });
  });

  readonly filter = computed((): ListFilter => {
    const gid = this.gid(),
      own = this.memo.gov();
    if (gid === null) return this.memo.nat();
    return own.gid === gid ? own.f : 'all';
  });
  readonly sort = this.memo.sort.asReadonly();
  readonly filters = computed((): PhoneSegItem[] => {
    const n = filterCounts(this.items());
    return FILTERS.map((v) => ({ v, label: cf('cfF-' + v), n: n[v] }));
  });
  readonly sorts: PhoneSegItem[] = SORTS.map((v) => ({ v, label: cf('cfS-' + v) }));
  readonly squares = (k: number) => squares(k, this.rtl);
  readonly cards = computed(() =>
    listed(this.items(), this.filter(), this.sort()).map((i) => ({
      ...i,
      place: i.rank ? digits(i.rank) : '—',
      word: cf('cfF-' + FILTER_OF[i.st]),
      line: i.dots ? cf('cfDots', dotCounts(i.dots)) : '',
    })),
  );
  setFilter(v: string): void {
    const gid = this.gid(),
      f = v as ListFilter;
    if (gid === null) this.memo.nat.set(f);
    else this.memo.gov.set({ gid, f });
  }
  setSort(v: string): void {
    this.memo.sort.set(v as ListSort);
  }
}
