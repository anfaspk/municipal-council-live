import {
  afterRenderEffect,
  booleanAttribute,
  Directive,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { FRAME_SCOPE, FrameLoop } from './frame-loop.service';
import { Glide } from './glide';
import { reducedMotion } from './reduced-motion';

const STILL = '.still, .tva-still, .tva-settled';

export function glideRows(
  rows: () => readonly unknown[] | null,
  rise: () => string,
  o: { lift?: () => number; enter?: () => boolean } = {},
): void {
  const host: HTMLElement = inject(ElementRef).nativeElement,
    frames = inject(FrameLoop),
    scope = inject(FRAME_SCOPE);
  let glide: Glide | null = null;
  afterRenderEffect(() => {
    if (!rows() || frames.isPaused(scope)) return;
    glide ??= new Glide(host, rise(), o.enter?.());
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('[data-id]')),
      lift = o.lift?.() ?? 0.012;
    if (nodes[0]?.dataset['at'])
      nodes.sort((a, b) => Number(a.dataset['at']) - Number(b.dataset['at']));
    glide.update(nodes, reducedMotion() || !!host.closest(STILL), () => lift);
  });
}

@Directive({ selector: '[mjGlide]' })
export class GlideDirective {
  readonly rows = input.required<readonly unknown[]>({ alias: 'mjGlide' });
  readonly glideRise = input.required<string>();
  readonly glideLift = input(0.012);
  readonly glideEnter = input(false, { transform: booleanAttribute });

  constructor() {
    glideRows(this.rows, this.glideRise, { lift: this.glideLift, enter: this.glideEnter });
  }
}
