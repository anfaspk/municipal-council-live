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
import { fmt, name } from '../../domain/format';
import { regionName, REGIONS, regionWils, WILAYAT } from '../../domain/places/places';
import { normalizeAr } from '../../domain/validate/search';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';

export interface VcPlace {
  gov: number | null;
  wil: number | null;
  vil: number | null;
}
type Level = 'gov' | 'wil' | 'vil';

@Component({
  selector: 'div[vcPlace]',
  imports: [VcTPipe, IconComponent],
  host: {
    class: 'vc-place',
    role: 'group',
    '[attr.aria-label]': 'label',
    '(document:pointerdown)': 'outside($event)',
  },
  template: `<span class="vc-place-ic" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></svg>
    </span>
    <ol class="vc-path">
      @for (c of crumbs(); track $index; let last = $last) {
        <li>
          @if (last && c.level) {
            <button type="button" class="vc-pill on" aria-haspopup="dialog" [attr.aria-expanded]="pop() === c.level" (click)="open(c.level)">
              <span [attr.lang]="c.level === 'vil' ? 'ar' : null">{{ c.label }}</span><i class="vc-caret" aria-hidden="true"></i>
            </button>
          } @else {
            <button type="button" class="vc-pill" [class.on]="last" [attr.aria-current]="last ? 'page' : null" (click)="go.emit(c.to)">
              {{ c.label }}
            </button>
          }
        </li>
      }
      @if (next(); as n) {
        <li>
          <button type="button" class="vc-pill add" aria-haspopup="dialog" [attr.aria-expanded]="pop() === n" (click)="open(n)">
            <span class="vc-plus" aria-hidden="true"></span>{{ addKey() | vcT }}
          </button>
        </li>
      }
    </ol>
    @if (pop(); as l) {
      <div class="vc-pop" role="dialog" [attr.aria-label]="title()" (keydown)="popKey($event)">
        <header class="vc-pop-h">
          <b>{{ title() }}</b>
          @if (l === 'vil' && villagesIn().length) {
            <small>{{ 'vcVilCount' | vcT: { n: villagesIn().length } }}</small>
          }
        </header>
        @if (l === 'vil') {
          <label class="vc-search">
            <svg [mjIcon]="'search'"></svg>
            <input type="search" enterkeyhint="search" [attr.aria-label]="'vcFindVil' | vcT: { w: wilName() }"
              [placeholder]="'vcFindVil' | vcT: { w: wilName() }" [value]="q()" (input)="search($event)" />
          </label>
        }
        <ul class="vc-pop-l" [class.vil]="l === 'vil'">
          @for (o of choices(); track o.id) {
            <li>
              <button type="button" [class.on]="o.id === current()" [attr.aria-current]="o.id === current() ? 'true' : null" (click)="choose(o.id)">
                <span [attr.lang]="l === 'vil' ? 'ar' : null">{{ o.label }}</span>
                @if (o.sub) {
                  <small>{{ o.sub }}</small>
                }
              </button>
            </li>
          } @empty {
            <li class="vc-pop-none">{{ (l === 'vil' && !villagesIn().length ? 'vcVilLoading' : 'vcNoMatch') | vcT }}</li>
          }
        </ul>
      </div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcPlaceComponent {
  private readonly store = inject(VotersStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly place = input.required<VcPlace>();
  readonly vilName = input('');
  readonly go = output<VcPlace>();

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
        label: vc('vcWilWord', { n: this.wilName() }),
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
  protected readonly choices = computed(() => {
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
      .filter((v) => !q || normalizeAr(v.ar).includes(q) || normalizeAr(v.en ?? '').includes(q))
      .sort((a, b) => b.voted - a.voted)
      .map((v) => ({ id: v.id, label: name(v), sub: vc('vcVilVotes', { n: fmt(v.voted) }) }));
  });
  protected readonly current = computed(() => {
    const l = this.pop(),
      p = this.place();
    return l === 'gov' ? p.gov : l === 'wil' ? p.wil : l === 'vil' ? p.vil : null;
  });

  private villageName(id: number): string {
    return name(this.villagesIn().find((v) => v.id === id)) || this.vilName() || fmt(id);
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
