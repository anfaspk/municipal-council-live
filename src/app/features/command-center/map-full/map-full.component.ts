import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { GEO } from '../../../domain/geo/geo.data';
import { projector, Size } from '../../../domain/geo/projection';
import { TurnoutStore } from '../../../data/turnout.store';
import { turnout } from '../../../domain/stats/turnout';
import { keyOf } from '../../../shared/motion/screen-keys';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { MapFocusComponent } from '../map/map-focus.component';
import { mapViewBox0 } from '../map/oman-map.model';
import { OmanMapComponent } from '../map/oman-map.component';
import { GovRailComponent } from '../rail/gov-rail.component';

/** How long each governorate stays selected while playing. */
const STEP_MS = 15000;
/** Share of the stage the tilted map may fill (room for the drop shadow and glow). */
const FILL = 0.94;

let outlinePts: number[] | undefined;
/** Flat x,y pairs of the national outline path (absolute M/L commands only). */
function outline(): number[] {
  return (outlinePts ??= (GEO.outline.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number));
}

/**
 * The map's CSS tilt uses a fixed perspective, so on the tall full-screen stage
 * the near (bottom) edge is magnified more and the projected map sits low,
 * spilling under the card. Project the outline exactly like the labels do and
 * return the offset + scale that centre it and keep it inside the stage.
 */
function centring(size: Size): { dx: number; dy: number; k: number } {
  const project = projector(mapViewBox0(GEO.w, GEO.h), size),
    pts = outline();
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const p = project(pts[i]!, pts[i + 1]!);
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  if (!(x1 > x0 && y1 > y0)) return { dx: 0, dy: 0, k: 1 };
  const k = Math.min(1, (size.width * FILL) / (x1 - x0), (size.height * FILL) / (y1 - y0));
  return {
    k,
    dx: -k * ((x0 + x1) / 2 - size.width / 2),
    dy: -k * ((y0 + y1) / 2 - size.height / 2),
  };
}

/**
 * Full-screen copy of the dashboard map section (`.cc-map`).
 * Kept as its own component (own template + styles) so the full-screen
 * layout can change without touching the dashboard section.
 */
@Component({
  selector: '[ccMapFull]',
  imports: [GovRailComponent, OmanMapComponent, MapFocusComponent, IconComponent, TPipe],
  host: {
    class: 'cc-mapfull',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '(document:keydown)': 'key($event)',
  },
  templateUrl: './map-full.component.html',
  styleUrl: './map-full.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapFullComponent {
  readonly closed = output<void>();
  protected readonly label = t('railTitle');
  protected readonly playing = signal(false);
  private readonly state = inject(CommandCenterState);
  private readonly stats = inject(TurnoutStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;
  private ro?: ResizeObserver;
  /** Governorate the player highlighted last. */
  private last: string | null = null;

  constructor() {
    afterNextRender(() => {
      this.host.querySelector<HTMLElement>('.mf-close')?.focus({ preventScroll: true });
      const stage = this.host.querySelector<HTMLElement>('.map-stage');
      if (!stage) return;
      this.centre(stage);
      this.ro = new ResizeObserver(() => this.centre(stage));
      this.ro.observe(stage);
    });
    inject(DestroyRef).onDestroy(() => {
      this.ro?.disconnect();
      clearTimeout(this.timer);
      if (this.playing() && this.state.hot() === this.last) this.state.setHot(null);
    });
  }

  /** Offsets the map layers (not the HUD corners) so the tilted map sits centred. */
  private centre(stage: HTMLElement): void {
    const size = { width: stage.offsetWidth, height: stage.offsetHeight };
    if (!size.width || !size.height) return;
    const c = centring(size);
    stage.style.setProperty('--mf-dx', c.dx.toFixed(1) + 'px');
    stage.style.setProperty('--mf-dy', c.dy.toFixed(1) + 'px');
    stage.style.setProperty('--mf-k', c.k.toFixed(4));
  }

  toggle(): void {
    if (this.playing()) this.pause();
    else this.play();
  }
  private play(): void {
    this.playing.set(true);
    this.last = this.state.hot() ?? this.last;
    this.step();
  }
  private pause(): void {
    this.playing.set(false);
    clearTimeout(this.timer);
  }
  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.step(), STEP_MS);
  }
  /**
   * Hover-highlight the next governorate in the rail's current order (same as
   * pointing at it — nothing is opened), looping at the end. While a
   * governorate is drilled into, the player waits instead of advancing.
   */
  private step(): void {
    if (this.state.pinned()) return this.schedule();
    const ids = this.order();
    if (!ids.length) return this.pause();
    const next = ids[(ids.indexOf(this.last ?? '') + 1) % ids.length]!;
    this.last = next;
    this.state.setHot(next);
    this.schedule();
  }
  private order(): string[] {
    const govs = this.stats.govs().slice();
    if (this.state.sort() === 'order') govs.sort((a, b) => a.apiId - b.apiId);
    else govs.sort((a, b) => turnout(b) - turnout(a));
    return govs.map((g) => g.id);
  }

  key(e: KeyboardEvent): void {
    // Esc first backs out of a drilled governorate (handled by the dashboard),
    // and only closes full screen when nothing is pinned.
    if (keyOf(e) !== 'Escape' || e.defaultPrevented || this.state.pinned()) return;
    e.preventDefault();
    this.closed.emit();
  }
}
