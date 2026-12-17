import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { t, TextPart, tParts } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { fmt, name } from '../../../domain/format';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { DigitsPipe, FmtPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { govShade } from '../../../shared/ui/gov-shade';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../../command-center/command-center.state';
import { MapClockComponent } from './map-clock.component';
import { NavRow, navRows, wilNavRows } from './map-full.model';

const OUT_MS = 260;
const IN_MS = 1000;
const ONE_LINE = 34;
const THREE_LINES = 70;

/** The full-screen map's navigator: every governorate, ranked; a row drives the map's choice. */
@Component({
  selector: 'aside[mfNav]',
  imports: [DigitsPipe, FmtPipe, GlyphComponent, IconComponent, MapClockComponent, PctPipe, TPipe],
  host: { class: 'mf-nav mj-glass', '[attr.aria-label]': 'label()' },
  templateUrl: './map-nav.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapNavComponent {
  protected readonly state = inject(CommandCenterState);
  protected readonly stats = inject(TurnoutStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly listed = signal<string | null>(this.state.pinned());
  protected readonly phase = signal<'' | 'out' | 'in'>('');
  protected readonly back = signal(false);
  protected readonly wg = computed(() => {
    const id = this.listed();
    return id ? (this.stats.gov(id) ?? null) : null;
  });
  protected readonly label = computed(() => {
    const g = this.wg();
    return g ? t('wilOf', { g: name(g) }) : t('railTitle');
  });
  protected readonly title = computed(() => {
    const g = this.wg();
    return g ? t('wilOf', { g: name(g) }) : t('govs');
  });
  protected readonly count = computed(() => {
    const g = this.wg();
    return g ? t('wilCount', { n: g.wils.length }) : t('govCount', { n: this.rows().length });
  });
  protected readonly rows = computed<NavRow[]>(() => {
    const g = this.wg();
    return g
      ? wilNavRows(g)
      : navRows(this.stats.ranked(), (id) => this.stats.rankOf(id), 'turnout');
  });
  protected readonly lit = computed(() =>
    this.wg() ? (this.state.wilHot() ?? this.state.wilSel()) : this.state.focus(),
  );
  protected readonly at = computed(() => {
    const id = this.lit();
    return this.rows().findIndex((r) => r.id === id);
  });
  /* the highlight fades where it stood instead of running back to the first row */
  protected readonly lastAt = linkedSignal<number, number>({
    source: this.at,
    computation: (at, was) => (at >= 0 ? at : (was?.value ?? 0)),
  });
  protected readonly shade = govShade;
  private order = new Map<string, number>();
  private places = new Map<string, number>();
  private target = this.state.pinned();
  private tOut?: ReturnType<typeof setTimeout> | undefined;
  private tIn?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const to = this.state.pinned();
      untracked(() => this.swap(to));
    });
    let ro: ResizeObserver | undefined;
    afterNextRender(() => {
      const list = this.host.querySelector<HTMLElement>('.mf-list');
      if (!list || typeof ResizeObserver !== 'function') return;
      ro = new ResizeObserver(([e]) => this.fit(list, e!.contentRect.height));
      ro.observe(list);
    });
    inject(DestroyRef).onDestroy(() => {
      ro?.disconnect();
      clearTimeout(this.tOut);
      clearTimeout(this.tIn);
    });
    afterRenderEffect(() => {
      const rows = this.rows(),
        moved = rows.some((r, i) => this.order.get(r.key) !== i),
        was = this.places,
        glide = moved && was.size > 0 && !reducedMotion();
      if (!moved) return;
      if (was.size) this.host.classList.add('mf-set');
      this.order = new Map(rows.map((r, i) => [r.key, i]));
      const nodes = this.nodes();
      this.places = new Map(nodes.map((n) => [n.dataset['key']!, n.offsetTop]));
      if (!glide) return;
      nodes.forEach((n) => {
        const key = n.dataset['key']!,
          from = was.get(key),
          to = this.places.get(key)!;
        if (from !== undefined && from !== to)
          n.animate([{ transform: `translateY(${from - to}px)` }, { transform: 'none' }], {
            duration: 600,
            easing: 'cubic-bezier(.16,1,.3,1)',
          });
      });
    });
  }

  protected cnt(r: NavRow): TextPart[] {
    return tParts('ofRegVoters', { v: fmt(r.voted), r: fmt(r.reg) }, ['v', 'r']);
  }

  private fit(list: HTMLElement, h: number): void {
    if (!h) return;
    list.style.setProperty('--lh', h.toFixed(1) + 'px');
    const css = getComputedStyle(list),
      n = this.rows().length || 1,
      gap = parseFloat(css.getPropertyValue('--gap')) || 0,
      max = parseFloat(css.getPropertyValue('--rmax')) || Infinity,
      rh = Math.min(max, (h - (n - 1) * gap) / n);
    list.classList.toggle('is-one', rh < ONE_LINE);
    list.classList.toggle('is-three', rh >= THREE_LINES);
  }

  private swap(to: string | null): void {
    if (to === this.target) return;
    this.target = to;
    clearTimeout(this.tOut);
    clearTimeout(this.tIn);
    const list = this.host.querySelector<HTMLElement>('.mf-list'),
      focused = !!list?.contains(document.activeElement),
      show = () => {
        this.listed.set(to);
        if (list)
          afterNextRender(() => this.fit(list, list.clientHeight), { injector: this.injector });
        if (focused)
          afterNextRender(() => this.nodes()[0]?.focus({ preventScroll: true }), {
            injector: this.injector,
          });
      };
    if (reducedMotion() || !list) {
      this.phase.set('');
      show();
      return;
    }
    this.back.set(to === null);
    this.phase.set('out');
    this.tOut = setTimeout(() => {
      show();
      this.phase.set('in');
      this.tIn = setTimeout(() => this.phase.set(''), IN_MS);
    }, OUT_MS);
  }

  private nodes(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>('.mf-row'));
  }
  protected over(r: NavRow): void {
    if (this.wg()) this.state.wilHot.set(r.id);
    else if (!this.state.pinned()) this.state.setHot(r.id);
  }
  protected out(): void {
    if (this.wg()) this.state.wilHot.set(null);
    else if (!this.state.pinned()) this.state.setHot(null);
  }
  protected pick(r: NavRow): void {
    if (this.wg()) this.state.wilSel.set(this.state.wilSel() === r.id ? null : r.id);
    else if (this.state.pinned() === r.id) this.state.close();
    else this.state.open(r.id);
  }
  protected on(r: NavRow): boolean {
    return this.wg() ? r.id === this.state.wilSel() : r.id === this.state.pinned();
  }
  protected key(e: KeyboardEvent, r: NavRow): void {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.pick(r);
      return;
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const all = this.nodes(),
      to = all[all.indexOf(e.currentTarget as HTMLElement) + step];
    if (!to) return;
    e.preventDefault();
    to.focus();
  }
}
