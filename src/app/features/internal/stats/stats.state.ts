import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { LangState } from '../../../core/i18n/lang.state';
import { DsPlacesStore } from './ds-places.store';
import { StSort, StSortKey } from './ds-charts-more';
import { DsStore } from './ds.store';
import { DsAt } from './ds.types';
import { atOf, childrenOf, readAddress, StTab, writeAddress } from './stats-address';

@Injectable({ providedIn: 'root' })
export class StatsState {
  readonly store = inject(DsStore);
  readonly places = inject(DsPlacesStore);
  private readonly clock = inject(ServerClock);
  readonly lang = inject(LangState).lang;

  private readonly start = readAddress(location.search);
  readonly tab = signal<StTab>(this.start.tab);
  readonly hours = computed(() => this.tab() === 'hours');
  readonly gov = signal<number | null>(this.start.gov);
  readonly wil = signal<number | null>(this.start.wil);
  readonly lit = signal<number | null>(this.start.lit);
  readonly sort = signal<StSort>({ key: 'order', down: true });

  readonly at = computed<DsAt>(() => atOf(this.gov(), this.wil()), {
    equal: (a, b) => a.scope === b.scope && a.id === b.id,
  });
  readonly children = computed(() => childrenOf(this.gov()));
  readonly voting = computed(() => this.clock.phase() === 'live' && !this.clock.closed());

  readonly data = computed(() => {
    const d = this.store.data();
    return d && d.tab === this.tab() ? d : null;
  });
  readonly litOn = computed(() => {
    const id = this.lit(),
      d = this.data();
    return id !== null && d?.items.some((i) => i.id === id) ? id : null;
  });

  constructor() {
    effect(() => {
      const tab = this.tab(),
        ask = tab === 'hours' ? undefined : { tab, at: this.at(), age: '21plus' as const };
      untracked(() => this.store.watch(ask));
    });
    effect(() => {
      const tab = this.tab(),
        places = this.children();
      untracked(() =>
        tab === 'hours' ? this.places.watch('dis', undefined) : this.places.watch(tab, places),
      );
    });
    effect(() => {
      const search = writeAddress(
        { tab: this.tab(), gov: this.gov(), wil: this.wil(), lit: this.lit() },
        location.search,
      );
      if (search !== location.search)
        history.replaceState(history.state, '', location.pathname + search + location.hash);
    });
  }

  pickTab(tab: StTab): void {
    if (tab === this.tab()) return;
    this.tab.set(tab);
    this.lit.set(null);
  }
  pickGov(id: number | null): void {
    this.gov.set(id);
    this.wil.set(null);
  }
  pickWil(id: number | null): void {
    this.wil.set(id);
  }
  drill(at: DsAt): void {
    if (at.scope === 'region') this.pickGov(at.id);
    else if (at.scope === 'wilayat') this.wil.set(this.wil() === at.id ? null : at.id);
  }
  up(): void {
    if (this.wil() !== null) this.wil.set(null);
    else this.pickGov(null);
  }
  pick(id: number): void {
    this.lit.set(this.litOn() === id ? null : id);
  }
  sortBy(key: StSortKey): void {
    const s = this.sort();
    this.sort.set(s.key === key ? { key, down: !s.down } : { key, down: true });
  }
}
