import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { ScreenState } from '../../core/screen/screen.state';
import { type CmpPlace, CompareStore } from '../../data/compare.store';
import {
  type CmpCode,
  LIVE_CODE,
  sortRows,
  type UnitSort,
  unitRows,
} from '../../domain/compare/compare';
import { digits, name } from '../../domain/format';
import { regionName, REGIONS, regionWils, WILAYAT } from '../../domain/places/places';
import { cmp } from './compare-strings';
import { electionViews, type HoursMode } from './compare.model';

const OMAN: CmpPlace = { scope: 'overall', id: 0 };

@Injectable({ providedIn: 'root' })
export class CompareView {
  private readonly screen = inject(ScreenState);
  readonly store = inject(CompareStore);

  readonly place = signal<CmpPlace>(OMAN);
  readonly hidden = signal<ReadonlySet<CmpCode>>(new Set());
  readonly mode = signal<HoursMode>('hour');
  readonly sort = signal<UnitSort>('order');
  readonly table = signal<boolean | null>(false);
  private readonly told = signal<'' | 'place' | 'keep'>('');
  private live = false;
  private booted = false;

  readonly gov = computed(() => {
    const p = this.place();
    if (p.scope === 'region') return p.id;
    return p.scope === 'wilayat' ? (WILAYAT.find((w) => w.id === p.id)?.region ?? null) : null;
  });
  readonly wil = computed(() => (this.place().scope === 'wilayat' ? this.place().id : null));
  readonly wils = computed(() => {
    const g = this.gov();
    return g === null ? [] : regionWils(g).map((w) => ({ id: w.id, name: name(w) }));
  });
  readonly placeName = computed(() => {
    const g = this.gov(),
      w = this.wil();
    if (w !== null) return name(WILAYAT.find((x) => x.id === w));
    return g === null ? cmp('cmpOman') : regionName(g);
  });

  readonly say = computed(() => {
    const k = this.told();
    if (k === 'place') return cmp('cmpSay', { p: this.placeName() });
    return k ? cmp('cmpKeep') : '';
  });

  readonly all = computed(() => this.store.data()?.elections ?? []);
  readonly els = computed(() => {
    const h = this.hidden();
    return this.all().filter((e) => !h.has(e.code));
  });
  readonly views = computed(() => electionViews(this.els()));
  readonly liveEl = computed(() =>
    this.store.live() ? (this.all().find((e) => e.code === LIVE_CODE) ?? null) : null,
  );
  readonly liveRun = computed(() => {
    const e = this.liveEl();
    return e && !this.hidden().has(e.code) ? e.code : null;
  });
  readonly liveHours = computed(() => {
    const e = this.liveEl();
    return e && this.liveRun() ? cmp('cmpHoursLive', { y: digits(e.year) }) : '';
  });
  readonly rows = computed(() => sortRows(unitRows(this.els()), this.sort()));
  readonly unitKind = computed((): 'gov' | 'wil' | null =>
    this.place().scope === 'overall' ? 'gov' : this.place().scope === 'region' ? 'wil' : null,
  );

  constructor() {
    effect(() => {
      if (!this.screen.is('compare')) this.live = false;
    });
  }

  open(again: boolean): void {
    if (this.live) return;
    this.live = true;
    const link = this.screen.takeBootWil(),
      boot = again || !this.booted ? this.screen.bootRegion : null;
    this.booted = true;
    if (link) this.place.set({ scope: 'wilayat', id: link.wil });
    else if (boot && boot !== 'nat' && REGIONS.some((r) => String(r.id) === boot))
      this.place.set({ scope: 'region', id: +boot });
  }

  go(p: CmpPlace): void {
    this.place.set(p);
    this.sort.set('order');
    this.told.set('place');
  }
  pickGov(v: string): void {
    this.go(v ? { scope: 'region', id: +v } : OMAN);
  }
  pickWil(v: string): void {
    const g = this.gov();
    if (v) this.go({ scope: 'wilayat', id: +v });
    else if (g !== null) this.go({ scope: 'region', id: g });
  }
  openUnit(id: number): void {
    this.go({ scope: this.unitKind() === 'gov' ? 'region' : 'wilayat', id });
  }
  up(): boolean {
    const p = this.place(),
      g = this.gov();
    if (p.scope === 'wilayat' && g !== null) this.go({ scope: 'region', id: g });
    else if (p.scope === 'region') this.go(OMAN);
    else return false;
    return true;
  }

  toggle(code: CmpCode): void {
    const h = new Set(this.hidden());
    if (h.has(code)) h.delete(code);
    else if (this.all().filter((e) => !h.has(e.code)).length > 1) h.add(code);
    else return this.told.set('keep');
    this.hidden.set(h);
  }
  showAll(): void {
    this.hidden.set(new Set());
  }
}
