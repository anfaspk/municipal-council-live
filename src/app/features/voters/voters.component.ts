import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../core/clock/server-clock.service';
import { Fullscreen } from '../../core/screen/fullscreen';
import { ScreenState } from '../../core/screen/screen.state';
import { VotersStore } from '../../data/voters.store';
import { clockStr, name } from '../../domain/format';
import { regionName, REGIONS, WILAYAT } from '../../domain/places/places';
import { VtAt, VtList } from '../../domain/voters/voters';
import { parseVotersQuery, votersQuery } from '../../domain/voters/voters-url';
import {
  axisOf,
  heatRows,
  hourCols,
  kpisOf,
  rangeOn,
  typesView,
  VT_DEFAULTS,
  VtFilters,
  VtRange,
} from '../../domain/voters/voters-view';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { keyOf } from '../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { trapTab } from '../../shared/ui/focus-trap';
import { IconComponent } from '../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { VcBarsComponent } from './vc-bars.component';
import { VcFiltersComponent, VcPlace } from './vc-filters.component';
import { VcHeatComponent } from './vc-heat.component';
import { VcHoursComponent } from './vc-hours.component';
import { VcKpisComponent } from './vc-kpis.component';
import { VcRingComponent } from './vc-ring.component';
import { VcSplitComponent } from './vc-split.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';

const OMAN: VcPlace = { gov: null, wil: null, vil: null };

@Component({
  selector: 'div.vc-root',
  imports: [
    IconComponent,
    LangSwitchComponent,
    VcTPipe,
    VcFiltersComponent,
    VcKpisComponent,
    VcRingComponent,
    VcBarsComponent,
    VcSplitComponent,
    VcHoursComponent,
    VcHeatComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'voters' }],
  host: {
    tabindex: '-1',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
    '[class.has-lit]': 'f().lit !== null',
    '(document:keydown)': 'onKey($event)',
  },
  templateUrl: './voters.component.html',
  styleUrls: ['./voters.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VotersComponent {
  private readonly screen = inject(ScreenState);
  private readonly clock = inject(ServerClock);
  protected readonly full = inject(Fullscreen);
  protected readonly store = inject(VotersStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly label = vc('vcTitle');
  protected readonly logos = { moi: MOI_LOGO, moiDark: MOI_LOGO_DARK, el: LOGO, elDark: LOGO_DARK };

  protected readonly isOpen = signal(false);
  protected readonly place = signal<VcPlace>(OMAN);
  protected readonly f = signal<VtFilters>(VT_DEFAULTS);
  protected readonly say = signal('');
  private booted = false;

  protected readonly at = computed<VtAt>(() => {
    const p = this.place();
    if (p.vil !== null) return { scope: 'village', id: p.vil };
    if (p.wil !== null) return { scope: 'wilayat', id: p.wil };
    return p.gov !== null ? { scope: 'region', id: p.gov } : { scope: 'overall', id: 0 };
  });
  protected readonly data = this.store.data;
  protected readonly range = computed(() => {
    const d = this.data();
    return d ? rangeOn(axisOf(d), this.f().hours) : null;
  });
  protected readonly work = computed(() => this.view('work'));
  protected readonly edu = computed(() => this.view('edu'));
  protected readonly det = computed(() => (this.f().by === 'work' ? this.work() : this.edu()));
  protected readonly byName = computed(() => vc(this.f().by === 'work' ? 'vcWork' : 'vcEdu'));
  protected readonly kpis = computed(() => {
    const d = this.data();
    return d ? kpisOf(d, this.f().sex, this.range()) : null;
  });
  protected readonly cols = computed(() => {
    const d = this.data(),
      f = this.f();
    return d ? hourCols(d, f.by, f.sex, f.cum) : [];
  });
  protected readonly heat = computed(() => {
    const d = this.data(),
      f = this.f();
    return d ? heatRows(d, f.by, f.sex) : [];
  });
  protected readonly detTypes = computed(() => this.data()?.[this.f().by] ?? []);
  protected readonly empty = computed(() => this.data()?.total.t === 0);
  protected readonly startsAt = computed(() => {
    const s = this.clock.votingStart();
    return s === null ? null : clockStr(s);
  });

  constructor() {
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () => this.host.querySelector<HTMLElement>('.vc-filters'),
    });
    effect(() => {
      const on = this.screen.is('voters');
      untracked(() => (on ? this.open() : this.isOpen.set(false)));
    });
    effect(() => {
      const at = this.isOpen() ? this.at() : null;
      untracked(() => this.store.watch(at));
      if (!at) return;
      const p = this.place(),
        own = votersQuery(this.f(), p.vil);
      untracked(() => this.screen.votersAddress(p.gov === null ? null : String(p.gov), p.wil, own));
    });
    inject(DestroyRef).onDestroy(() => this.store.watch(null));
  }

  private view(list: VtList) {
    const d = this.data(),
      f = this.f();
    return d ? typesView(d, list, f.sex, this.range(), f.sort) : null;
  }

  private open(): void {
    this.isOpen.set(true);
    if (!this.booted) {
      this.booted = true;
      const q = parseVotersQuery(location.search),
        link = this.screen.takeBootWil(),
        boot = this.screen.bootRegion;
      this.f.set(q.filters);
      if (link) this.place.set({ gov: +link.gov, wil: link.wil, vil: q.vil });
      else if (boot && boot !== 'nat' && REGIONS.some((r) => String(r.id) === boot))
        this.place.set({ gov: +boot, wil: null, vil: null });
    }
    afterNextRender(() => this.host.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected close(): void {
    this.screen.leave('voters');
  }

  protected go(p: VcPlace): void {
    this.place.set(p);
    this.say.set(this.placeName(p));
  }
  private placeName(p: VcPlace): string {
    if (p.vil !== null) return this.data()?.vil?.ar ?? '';
    if (p.wil !== null) return name(WILAYAT.find((w) => w.id === p.wil));
    return p.gov === null ? vc('vcOman') : regionName(p.gov);
  }
  protected set(patch: Partial<VtFilters>): void {
    this.f.update((f) => ({ ...f, ...patch }));
  }
  protected setHours(r: VtRange | null): void {
    this.set({ hours: r });
  }
  protected reset(): void {
    this.f.set(VT_DEFAULTS);
    this.say.set(vc('vcReset'));
  }
  protected pick(id: number): void {
    const off = this.f().lit === id;
    this.set({ lit: off ? null : id });
    const t = [...(this.data()?.work ?? []), ...(this.data()?.edu ?? [])].find((x) => x.id === id);
    this.say.set(off ? vc('vcLitOff') : vc('vcLitSay', { n: t ? name(t) : '' }));
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('voters') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = !!target?.closest('input, select, textarea');
    if (e.key === 'Tab') return trapTab(this.host, e, 'button, input, [tabindex="0"]');
    if (keyOf(e) === 'Escape') {
      e.preventDefault();
      if (this.f().lit !== null) this.set({ lit: null });
      else if (this.f().hours) this.set({ hours: null });
      else this.close();
      return;
    }
    if (!field && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      this.full.toggle();
    }
  }
}
