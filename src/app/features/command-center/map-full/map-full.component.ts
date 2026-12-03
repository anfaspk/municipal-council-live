import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { Fullscreen } from '../../../core/screen/fullscreen';
import { ScreenState } from '../../../core/screen/screen.state';
import { name } from '../../../domain/format';
import { GEO } from '../../../domain/geo/geo.data';
import { projector, Size } from '../../../domain/geo/projection';
import { TurnoutStore } from '../../../data/turnout.store';
import { regionOrder } from '../../../domain/places/places';
import { placeList } from '../../../domain/stats/place-list';
import { BANDS, yetOf } from '../../../domain/stats/turnout';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { keyOf } from '../../../shared/motion/screen-keys';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../../shared/ui/brand';
import { IconComponent } from '../../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../../shared/ui/lang-switch.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { mapViewBox0 } from '../map/oman-map.model';
import { OmanMapComponent } from '../map/oman-map.component';
import { MapDeepComponent } from './map-deep.component';
import { MapNavComponent } from './map-nav.component';

const STEP_MS = 15000;
const FILL = 0.94;
/* the map may be drawn this much larger than its own fit, to use the tall stage */
const GROW = 1.16;
/* the closing movement, as long as its longest transition (styles/_motion.scss, .mf-out) */
const LEAVE_MS = 420;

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
  const k = Math.min(GROW, (size.width * FILL) / (x1 - x0), (size.height * FILL) / (y1 - y0));
  return {
    k,
    dx: -k * ((x0 + x1) / 2 - size.width / 2),
    dy: -k * ((y0 + y1) / 2 - size.height / 2),
  };
}

@Component({
  selector: '[ccMapFull]',
  imports: [
    CountUpDirective,
    MapNavComponent,
    MapDeepComponent,
    OmanMapComponent,
    IconComponent,
    LangSwitchComponent,
    TPipe,
  ],
  providers: [CountUpGroup],
  host: {
    class: 'cc-mapfull',
    '[class.mf-out]': 'leaving()',
    '[class.mf-drilled]': 'state.drilled()',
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
  protected readonly state = inject(CommandCenterState);
  protected readonly screen = inject(ScreenState);
  protected readonly full = inject(Fullscreen);
  protected readonly liveCount = t('cLiveCount');
  protected readonly night = computed(() => this.state.theme() === 'night');
  protected readonly moi = MOI_LOGO;
  protected readonly moiDark = MOI_LOGO_DARK;
  protected readonly election = LOGO;
  protected readonly electionDark = LOGO_DARK;
  protected readonly stats = inject(TurnoutStore);
  protected readonly nat = this.stats.national;
  protected readonly regKnown = computed(() => !this.nat().unread.includes('registered'));
  protected readonly yet = computed(() => yetOf(this.nat().registered, this.nat().voted));
  protected readonly focused = computed(() => {
    const id = this.state.focus();
    return name(id ? this.stats.gov(id) : null);
  });
  protected readonly bandKeys = BANDS;
  /** The map's colours: turnout bands, or each governorate's own. */
  protected readonly bands = signal(true);
  protected readonly leaving = signal(false);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;
  private out?: ReturnType<typeof setTimeout>;
  private ro?: ResizeObserver;
  private last: string | null = null;

  constructor() {
    inject(CountUpGroup).live = true;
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
      clearTimeout(this.out);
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
    this.leave();
  }

  /** Plays the opening backwards, then hands the dashboard back. */
  protected leave(): void {
    if (this.leaving()) return;
    if (reducedMotion()) return this.closed.emit();
    this.leaving.set(true);
    this.out = setTimeout(() => this.closed.emit(), LEAVE_MS);
  }
}
