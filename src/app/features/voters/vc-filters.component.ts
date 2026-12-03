import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { VotersStore } from '../../data/voters.store';
import { fmt, hourStr, name } from '../../domain/format';
import { regionName, REGIONS, regionWils, WILAYAT } from '../../domain/places/places';
import { normalizeAr } from '../../domain/validate/search';
import { VtFilters, VtRange } from '../../domain/voters/voters-view';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';

export interface VcPlace {
  gov: number | null;
  wil: number | null;
  vil: number | null;
}
type Level = 'gov' | 'wil' | 'vil';
interface Choice {
  id: number;
  label: string;
  sub: string;
}

@Component({
  selector: 'nav[vcFilters]',
  imports: [VcTPipe, IconComponent],
  host: {
    class: 'vc-filters',
    '[attr.aria-label]': 'label',
    '(document:pointerdown)': 'outside($event)',
  },
  templateUrl: './vc-filters.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcFiltersComponent {
  private readonly store = inject(VotersStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly place = input.required<VcPlace>();
  readonly vilName = input('');
  readonly filters = input.required<VtFilters>();
  readonly range = input<VtRange | null>(null);
  readonly go = output<VcPlace>();
  readonly set = output<Partial<VtFilters>>();
  readonly resetAll = output<void>();

  protected readonly label = vc('vcPlace');
  protected readonly pop = signal<Level | null>(null);
  protected readonly q = signal('');

  protected readonly crumbs = computed(() => {
    const p = this.place(),
      out: { level: Level | null; label: string; to: VcPlace }[] = [
        { level: null, label: vc('vcOman'), to: { gov: null, wil: null, vil: null } },
      ];
    if (p.gov !== null)
      out.push({
        level: 'gov',
        label: vc('vcGovWord', { n: regionName(p.gov) }),
        to: { gov: p.gov, wil: null, vil: null },
      });
    if (p.gov !== null && p.wil !== null)
      out.push({
        level: 'wil',
        label: vc('vcWilWord', { n: name(WILAYAT.find((w) => w.id === p.wil)) }),
        to: { gov: p.gov, wil: p.wil, vil: null },
      });
    if (p.wil !== null && p.vil !== null)
      out.push({ level: 'vil', label: this.villageName(p.vil), to: p });
    return out;
  });
  protected readonly next = computed<Level | null>(() => {
    const p = this.place();
    return p.gov === null ? 'gov' : p.wil === null ? 'wil' : p.vil === null ? 'vil' : null;
  });
  protected readonly addKey = computed(() => {
    const n = this.next();
    return n === 'gov' ? 'vcAddGov' : n === 'wil' ? 'vcAddWil' : 'vcAddVil';
  });
  protected readonly wilName = computed(() => {
    const w = this.place().wil;
    return w === null ? '' : name(WILAYAT.find((x) => x.id === w));
  });
  protected readonly title = computed(() => {
    const l = this.pop(),
      p = this.place();
    if (l === 'gov') return vc('vcPickGov');
    if (l === 'wil') return vc('vcPickWil', { g: p.gov === null ? '' : regionName(p.gov) });
    return vc('vcPickVil', { w: this.wilName() });
  });
  protected readonly villagesIn = computed(() => {
    const w = this.place().wil;
    return w === null ? [] : this.store.villages(w);
  });
  protected readonly choices = computed<Choice[]>(() => {
    const l = this.pop(),
      p = this.place();
    if (l === 'gov') return REGIONS.map((r) => ({ id: r.id, label: regionName(r.id), sub: '' }));
    if (l === 'wil')
      return p.gov === null
        ? []
        : regionWils(p.gov).map((w) => ({ id: w.id, label: name(w), sub: '' }));
    if (l !== 'vil') return [];
    const q = normalizeAr(this.q());
    return [...this.villagesIn()]
      .filter((v) => !q || normalizeAr(v.ar).includes(q))
      .sort((a, b) => b.voted - a.voted)
      .map((v) => ({ id: v.id, label: v.ar, sub: vc('vcVilVotes', { n: fmt(v.voted) }) }));
  });
  protected readonly hoursText = computed(() => {
    const r = this.range();
    return r ? vc('vcHoursOn', { a: hourStr(r.from), b: hourStr(r.to + 1) }) : vc('vcHoursAll');
  });
  protected readonly current = computed(() => {
    const l = this.pop(),
      p = this.place();
    return l === 'gov' ? p.gov : l === 'wil' ? p.wil : l === 'vil' ? p.vil : null;
  });

  private villageName(id: number): string {
    return this.villagesIn().find((v) => v.id === id)?.ar || this.vilName() || fmt(id);
  }

  protected open(l: Level): void {
    if (this.pop() === l) return this.pop.set(null);
    this.q.set('');
    this.pop.set(l);
    const w = this.place().wil;
    if (l === 'vil' && w !== null) this.store.wantVillages(w);
  }
  protected choose(id: number): void {
    const l = this.pop(),
      p = this.place();
    this.pop.set(null);
    if (l === 'gov') this.go.emit({ gov: id, wil: null, vil: null });
    else if (l === 'wil') this.go.emit({ gov: p.gov, wil: id, vil: null });
    else if (l === 'vil') this.go.emit({ gov: p.gov, wil: p.wil, vil: id });
  }
  protected search(e: Event): void {
    this.q.set((e.target as HTMLInputElement).value);
  }
  protected popKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (this.q() && (e.target as HTMLElement).matches('input')) this.q.set('');
    else this.pop.set(null);
  }
  protected outside(e: PointerEvent): void {
    if (this.pop() && !this.host.contains(e.target as Node)) this.pop.set(null);
  }
}
