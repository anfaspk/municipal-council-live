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
import { regionOrder } from '../../../domain/places/places';
import { placeList } from '../../../domain/stats/place-list';
import { keyOf } from '../../../shared/motion/screen-keys';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { MapFocusComponent } from '../map/map-focus.component';
import { mapViewBox0 } from '../map/oman-map.model';
import { OmanMapComponent } from '../map/oman-map.component';
import { GovRailComponent } from '../rail/gov-rail.component';

const STEP_MS = 15000;
const FILL = 0.94;

let outlinePts: number[] | undefined;
function outline(): number[] {
  return (outlinePts ??= (GEO.outline.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number));
}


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
    return placeList(this.stats.govs(), 'order', (g) => regionOrder(g.apiId)).map((g) => g.id);
  }

  key(e: KeyboardEvent): void {
    if (keyOf(e) !== 'Escape' || e.defaultPrevented || this.state.pinned()) return;
    e.preventDefault();
    this.closed.emit();
  }
}
