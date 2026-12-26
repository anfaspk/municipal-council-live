import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { TvEaseDirective } from '../motion/tv-ease.directive';
import { TV_LIVE_CSS, TV_LIVE_MS } from '../motion/tv-live';
import { TvRollDirective } from '../motion/tv-roll.directive';
import { RegionColumns } from '../tv-geometry';
import { TvSlideState } from './tv-slide-state';
import { BANDS } from '../../../domain/stats/turnout';

const SHORTEST = Math.cos((16 * Math.PI) / 180) * 0.92;

@Component({
  selector: 'svg[appTvRegionColumns]',
  imports: [CountUpDirective, TvEaseDirective, TvRollDirective],
  host: {
    '[attr.viewBox]': 'columns().viewBox',
    preserveAspectRatio: 'xMidYMid meet',
    'aria-hidden': 'true',
  },
  templateUrl: './tv-region-columns.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvRegionColumnsComponent {
  readonly columns = input.required<RegionColumns>();
  protected readonly state = inject(TvSlideState);
  protected readonly spot = this.state.spot;
  protected readonly bands = BANDS;
  private readonly host = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;
  private size = { w: 0, h: 0 };

  constructor() {
    const ro = new ResizeObserver(([e]) => {
      const box = e!.contentBoxSize[0]!;
      this.size = { w: box.inlineSize, h: box.blockSize };
      this.units();
    });
    ro.observe(this.host);
    inject(DestroyRef).onDestroy(() => ro.disconnect());
    effect(() => this.units());
    const live = inject(CountUpGroup, { optional: true });
    afterRenderEffect({ write: () => this.moveCards(this.columns(), !!live?.live) });
  }

  private places = new Map<number, { x: number; y: number }>();
  private moveCards(c: RegionColumns, live: boolean): void {
    const was = this.places;
    this.places = new Map(c.labels.map((l) => [l.id, { x: +l.nm.cx, y: +l.nm.cy }]));
    if (!live) return;
    for (const [id, p] of this.places) {
      const o = was.get(id);
      if (!o || Math.hypot(o.x - p.x, o.y - p.y) < 0.5) continue;
      this.host
        .querySelector(`.tv-wlm[data-id="${id}"]`)
        ?.animate(
          [{ transform: `translate(${o.x - p.x}px, ${o.y - p.y}px)` }, { transform: 'none' }],
          { duration: TV_LIVE_MS, easing: TV_LIVE_CSS },
        );
    }
  }

  private units(): void {
    const [, , vw = 0, vh = 0] = this.columns().viewBox.split(' ').map(Number),
      { w, h } = this.size;
    if (!w || !h) return;
    this.host.style.setProperty('--tv-u', (Math.max(vw / w, vh / h) / SHORTEST).toFixed(4));
  }

  protected ref(b: string): string {
    return this.columns().id + '-' + b;
  }
  protected url(b: string): string {
    return 'url(#' + this.ref(b) + ')';
  }
  protected color(b: string): string {
    return 'var(--tv-band-' + b + ', var(--band-' + b + '))';
  }
}
