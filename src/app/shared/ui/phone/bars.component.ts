import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { LangState } from '../../../core/i18n/lang.state';
import { easeExpo } from '../../motion/easing';
import { FRAME_SCOPE, FrameHandle, FrameLoop } from '../../motion/frame-loop.service';
import { LIVE_MS } from '../../motion/live.directive';
import { tween } from '../../motion/tween';
import {
  type BarGroup,
  type BarsDraw,
  type BarsScale,
  type BarsSpec,
  drawBars,
  mixGroups,
  scaleOf,
} from './bars.model';

let made = 0;

@Component({
  selector: 'div[mjBars]',
  styleUrl: './bars.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mj-bars', dir: 'ltr' },
  template: `@let d = draw();
    <svg role="img" [attr.aria-label]="label()" [attr.width]="w()" height="224" [attr.viewBox]="'0 0 ' + w() + ' 224'">
      <defs><pattern [attr.id]="id" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="mj-bars-h" d="M0 0V5"/></pattern></defs>
      @for (t of d.ticks; track t.v) {<path class="mj-bars-t" [attr.d]="'M' + d.x0 + ' ' + t.y + 'H' + w()"/><text class="mj-bars-n" x="0" [attr.y]="t.y + 4">{{ t.label }}</text>}
      @for (g of d.groups; track g.id) {
        @for (b of g.bars; track $index) {<g class="mj-bars-b" [style.--c]="b.color"><path class="s" [attr.d]="b.side"/><path class="u" [attr.d]="b.top"/><path class="b" [attr.d]="b.solid"/>@if (b.hatch) {<path class="b" [attr.d]="b.hatch"/><path [attr.d]="b.hatch" [attr.fill]="fill"/>}</g>}
        @if (g.mark) {<circle class="mj-bars-m" [attr.cx]="g.x" [attr.cy]="g.y - 8" r="4"/>}
        <text class="mj-bars-l" [attr.x]="g.x" [attr.y]="d.foot">{{ g.label }}</text>@if (g.sub) {<text class="mj-bars-l sub" [attr.x]="g.x" y="221">{{ g.sub }}</text>}
      }
      @if (d.ref !== null) {<path class="mj-bars-r" [attr.d]="'M0 ' + d.ref + 'H' + w()"/>}
      @for (g of d.groups; track g.id) {@if (g.tip) {<text class="mj-bars-v" [attr.x]="g.x" [attr.y]="g.y - 6">{{ g.tip }}</text>}}
    </svg>`,
})
export class BarsComponent {
  readonly label = input.required<string>();
  readonly groups = input.required<readonly BarGroup[]>();
  readonly raised = input(false);
  readonly axis = input(true);
  readonly max = input<number | null>(null);
  readonly ref = input<number | null>(null);
  protected readonly id = 'mj-bars-' + ++made;
  protected readonly fill = 'url(#' + this.id + ')';
  protected readonly w = signal(320);
  private readonly spec = computed((): BarsSpec => ({
    w: this.w(),
    h: 224,
    raised: this.raised(),
    axis: this.axis(),
    max: this.max(),
    ref: this.ref(),
  }));
  protected readonly draw = computed(() => drawBars(this.groups(), this.spec()));

  readonly liveIntro = input(false, { transform: booleanAttribute });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly scope = inject(FRAME_SCOPE);
  private readonly lang = inject(LangState);
  private job: FrameHandle | null = null;
  private shown: { groups: readonly BarGroup[]; scale: BarsScale; ref: number | null } | null =
    null;
  private goal = '';

  constructor() {
    afterRenderEffect(() => {
      const to = this.groups(),
        spec = this.spec();
      untracked(() => this.go(to, spec));
    });
    inject(DestroyRef).onDestroy(() => this.job?.stop());
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width ?? 0);
      if (w) this.w.set(w);
    });
    ro.observe(this.host);
    inject(DestroyRef).onDestroy(() => ro.disconnect());
  }

  private go(to: readonly BarGroup[], spec: BarsSpec): void {
    const goal = JSON.stringify([to, spec.ref, spec.max]);
    if (goal === this.goal) return this.place(spec);
    this.goal = goal;
    this.job?.stop();
    this.job = null;
    const scale = scaleOf(to, spec),
      ref = spec.ref ?? null,
      from = this.shown ?? { groups: [], scale, ref },
      set = (k: number) => {
        const mix = (a: number, b: number) => a + (b - a) * k;
        this.shown = {
          groups: mixGroups(from.groups, to, k),
          scale: {
            ...scale,
            top: mix(from.scale.top, scale.top),
            room: mix(from.scale.room, scale.room),
          },
          ref: ref === null || from.ref === null ? ref : mix(from.ref, ref),
        };
        this.place(untracked(this.spec));
      };
    if (!this.shown && (!this.liveIntro() || this.lang.switched())) set(1);
    else {
      set(0);
      this.job = tween(this.frames, LIVE_MS, set, null, easeExpo, this.scope);
    }
  }

  private place(spec: BarsSpec): void {
    const s = this.shown;
    if (!s) return;
    const d: BarsDraw = drawBars(s.groups, { ...spec, ref: s.ref }, s.scale),
      all = (q: string) => Array.from(this.host.querySelectorAll(q)),
      put = (e: Element | undefined, a: Record<string, string | number>) => {
        for (const n in a) e?.setAttribute(n, String(a[n]));
      },
      end = 'H' + spec.w;
    all('.mj-bars-t').forEach((e, i) => {
      const t = d.ticks[i];
      if (t) put(e, { d: 'M' + d.x0 + ' ' + t.y + end });
    });
    all('.mj-bars-n').forEach((e, i) => {
      const t = d.ticks[i];
      if (t) put(e, { y: t.y + 4 });
    });
    const bars = d.groups.flatMap((g) => g.bars);
    all('.mj-bars-b').forEach((e, i) => {
      const b = bars[i],
        [side, top, solid, ...hatch] = Array.from(e.children);
      if (!b) return;
      put(side, { d: b.side });
      put(top, { d: b.top });
      put(solid, { d: b.solid });
      for (const h of hatch) put(h, { d: b.hatch });
    });
    all('.mj-bars-l:not(.sub)').forEach((e, i) => put(e, { x: d.groups[i]?.x ?? 0 }));
    const marks = d.groups.filter((g) => g.mark),
      subs = d.groups.filter((g) => g.sub),
      tips = d.groups.filter((g) => g.tip);
    all('.mj-bars-l.sub').forEach((e, i) => put(e, { x: subs[i]?.x ?? 0 }));
    all('.mj-bars-m').forEach((e, i) => {
      const g = marks[i];
      if (g) put(e, { cx: g.x, cy: g.y - 8 });
    });
    all('.mj-bars-v').forEach((e, i) => {
      const g = tips[i];
      if (!g) return;
      put(e, { x: g.x, y: g.y - 6 });
      const text = e.firstChild;
      if (text && text.nodeValue !== g.tip) text.nodeValue = g.tip;
    });
    if (d.ref !== null) put(all('.mj-bars-r')[0], { d: 'M0 ' + d.ref + end });
  }
}
