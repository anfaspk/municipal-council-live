import { computed, inject, Injectable, signal } from '@angular/core';
import { ServerClock } from '../../core/clock/server-clock.service';
import { ScreenState } from '../../core/screen/screen.state';
import { VotersStore } from '../../data/voters.store';
import { clockStr, name } from '../../domain/format';
import { regionName, REGIONS, WILAYAT } from '../../domain/places/places';
import type { VtAt, VtList } from '../../domain/voters/voters';
import { parseVotersQuery } from '../../domain/voters/voters-url';
import {
  typesView,
  VT_DEFAULTS,
  type VtFilters,
  type VtSex,
} from '../../domain/voters/voters-view';
import type { VcPlace } from './vc-place.component';
import { categoryOf, focusOf } from './voters.model';
import { vc } from './voters-strings';

const OMAN: VcPlace = { gov: null, wil: null, vil: null };

@Injectable({ providedIn: 'root' })
export class VotersView {
  private readonly screen = inject(ScreenState);
  private readonly clock = inject(ServerClock);
  readonly store = inject(VotersStore);

  readonly place = signal<VcPlace>(OMAN);
  readonly f = signal<VtFilters>(VT_DEFAULTS);
  private readonly told = signal<'' | 'place' | 'lit'>('');
  private booted = false;

  readonly at = computed<VtAt>(() => {
    const p = this.place();
    if (p.vil !== null) return { scope: 'village', id: p.vil };
    if (p.wil !== null) return { scope: 'wilayat', id: p.wil };
    return p.gov !== null ? { scope: 'region', id: p.gov } : { scope: 'overall', id: 0 };
  });
  readonly data = this.store.data;
  readonly work = computed(() => this.categoryFor('work', this.f().sex));
  readonly edu = computed(() => this.categoryFor('edu', this.f().sex));
  readonly cat = computed(() => (this.f().by === 'work' ? this.work() : this.edu()));
  readonly everyone = computed(() => this.categoryFor(this.f().by, 'all'));
  readonly lit = computed(() => {
    const id = this.f().lit;
    return id !== null && this.cat()?.groups.some((g) => g.type.id === id) ? id : null;
  });
  readonly focus = computed(() => {
    const c = this.cat();
    return c ? focusOf(c, this.lit()) : null;
  });
  readonly empty = computed(() => this.data()?.total.t === 0);
  readonly startsAt = computed(() => {
    const s = this.clock.votingStart();
    return s === null ? null : clockStr(s);
  });

  readonly placeName = computed(() => {
    const p = this.place();
    if (p.vil !== null) return this.vilName();
    if (p.wil !== null) return name(WILAYAT.find((w) => w.id === p.wil));
    return p.gov === null ? vc('vcOman') : regionName(p.gov);
  });
  readonly vilName = computed(() => {
    const p = this.place(),
      listed = p.wil === null ? undefined : this.store.villages(p.wil).find((v) => v.id === p.vil);
    return name(this.data()?.vil) || name(listed);
  });
  readonly say = computed(() => {
    const k = this.told(),
      g = k === 'lit' ? this.focus() : null;
    if (k === 'place') return this.placeName();
    return g && this.lit() !== null ? vc('vcLitSay', { n: name(g.type) }) : '';
  });

  private categoryFor(list: VtList, sex: VtSex) {
    const d = this.data();
    return d
      ? categoryOf(typesView(d, list, sex, null, 'most'), list === 'work' ? d.work : undefined)
      : null;
  }

  open(): void {
    if (this.booted) return;
    this.booted = true;
    const q = parseVotersQuery(location.search),
      link = this.screen.takeBootWil(),
      boot = this.screen.bootRegion;
    this.f.set({ ...VT_DEFAULTS, sex: q.filters.sex, by: q.filters.by, lit: q.filters.lit });
    if (link) this.place.set({ gov: +link.gov, wil: link.wil, vil: q.vil });
    else if (boot && boot !== 'nat' && REGIONS.some((r) => String(r.id) === boot))
      this.place.set({ gov: +boot, wil: null, vil: null });
  }

  go(p: VcPlace): void {
    this.place.set(p);
    this.told.set('place');
  }
  up(): boolean {
    const p = this.place();
    if (p.vil !== null) this.go({ ...p, vil: null });
    else if (p.wil !== null) this.go({ ...p, wil: null });
    else if (p.gov !== null) this.go(OMAN);
    else return false;
    return true;
  }
  setSex(sex: VtSex): void {
    this.f.update((f) => ({ ...f, sex }));
  }
  setTab(by: VtList): void {
    if (this.f().by !== by) this.f.update((f) => ({ ...f, by, lit: null }));
  }
  pick(id: number): void {
    const off = this.lit() === id;
    this.f.update((f) => ({ ...f, lit: off ? null : id }));
    this.told.set(off ? '' : 'lit');
  }
  clear(): boolean {
    if (this.lit() === null) return false;
    this.f.update((f) => ({ ...f, lit: null }));
    return true;
  }
}
