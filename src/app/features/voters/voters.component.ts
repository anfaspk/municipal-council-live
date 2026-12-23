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
import { typesView, VT_DEFAULTS, VtFilters, VtSex } from '../../domain/voters/voters-view';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { keyOf } from '../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { trapTab } from '../../shared/ui/focus-trap';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { StatTab, StatTabsComponent } from '../../shared/ui/stat-tabs.component';
import { VcFocusComponent } from './vc-focus.component';
import { VcGenderComponent } from './vc-gender.component';
import { VcPlace, VcPlaceComponent } from './vc-place.component';
import { VcRankComponent } from './vc-rank.component';
import { VcSummaryComponent } from './vc-summary.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTabsComponent } from './vc-tabs.component';
import { VcShareComponent } from './vc-share.component';
import { categoryOf, focusOf } from './voters.model';
import { vc } from './voters-strings';

const OMAN: VcPlace = { gov: null, wil: null, vil: null };

@Component({
  selector: 'div.vc-root',
  imports: [
    IconComponent,
    GlyphComponent,
    LangSwitchComponent,
    StatTabsComponent,
    VcTPipe,
    VcPlaceComponent,
    VcTabsComponent,
    VcSummaryComponent,
    VcRankComponent,
    VcShareComponent,
    VcGenderComponent,
    VcFocusComponent,
  ],
  providers: [{ provide: FRAME_SCOPE, useValue: 'voters' }],
  host: {
    tabindex: '-1',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '[class.on]': 'isOpen()',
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
  protected readonly sexes: { key: VtSex; label: string }[] = [
    { key: 'all', label: 'vcAll' },
    { key: 'm', label: 'vcMen' },
    { key: 'f', label: 'vcWomen' },
  ];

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
  protected readonly vilName = computed(() => name(this.data()?.vil));
  protected readonly work = computed(() => this.categoryFor('work'));
  protected readonly edu = computed(() => this.categoryFor('edu'));
  protected readonly cat = computed(() => (this.f().by === 'work' ? this.work() : this.edu()));
  protected readonly lit = computed(() => {
    const id = this.f().lit;
    return id !== null && this.cat()?.groups.some((g) => g.type.id === id) ? id : null;
  });
  protected readonly focus = computed(() => {
    const c = this.cat();
    return c ? focusOf(c, this.lit()) : null;
  });
  protected readonly empty = computed(() => this.data()?.total.t === 0);
  protected readonly startsAt = computed(() => {
    const s = this.clock.votingStart();
    return s === null ? null : clockStr(s);
  });

  constructor() {
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () => this.host.querySelector<HTMLElement>('.vc-hero'),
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

  private categoryFor(list: VtList) {
    const d = this.data();
    return d
      ? categoryOf(
          typesView(d, list, this.f().sex, null, 'most'),
          list === 'work' ? d.work : undefined,
        )
      : null;
  }

  private open(): void {
    this.isOpen.set(true);
    if (!this.booted) {
      this.booted = true;
      const q = parseVotersQuery(location.search),
        link = this.screen.takeBootWil(),
        boot = this.screen.bootRegion;
      this.f.set({ ...VT_DEFAULTS, sex: q.filters.sex, by: q.filters.by, lit: q.filters.lit });
      if (link) this.place.set({ gov: +link.gov, wil: link.wil, vil: q.vil });
      else if (boot && boot !== 'nat' && REGIONS.some((r) => String(r.id) === boot))
        this.place.set({ gov: +boot, wil: null, vil: null });
    }
    afterNextRender(() => this.host.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected tab(k: StatTab): void {
    this.screen.show(k);
  }

  protected close(): void {
    this.screen.leave('voters');
  }

  protected go(p: VcPlace): void {
    this.place.set(p);
    this.say.set(this.placeName(p));
  }
  private placeName(p: VcPlace): string {
    if (p.vil !== null) return name(this.data()?.vil);
    if (p.wil !== null) return name(WILAYAT.find((w) => w.id === p.wil));
    return p.gov === null ? vc('vcOman') : regionName(p.gov);
  }
  protected setSex(sex: VtSex): void {
    this.f.update((f) => ({ ...f, sex }));
  }
  protected setTab(by: VtList): void {
    if (this.f().by !== by) this.f.update((f) => ({ ...f, by, lit: null }));
  }
  protected pick(id: number): void {
    const off = this.lit() === id;
    this.f.update((f) => ({ ...f, lit: off ? null : id }));
    const g = this.cat()?.groups.find((x) => x.type.id === id);
    if (!off && g) this.say.set(vc('vcLitSay', { n: name(g.type) }));
  }

  protected onKey(e: KeyboardEvent): void {
    if (!this.screen.is('voters') || e.defaultPrevented) return;
    const target = e.target as HTMLElement | null,
      field = !!target?.closest('input, select, textarea');
    if (e.key === 'Tab') return trapTab(this.host, e, 'button, input, [tabindex="0"]');
    if (keyOf(e) === 'Escape') {
      e.preventDefault();
      if (this.lit() !== null) this.f.update((f) => ({ ...f, lit: null }));
      else this.close();
      return;
    }
    if (!field && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      this.full.toggle();
    }
  }
}
