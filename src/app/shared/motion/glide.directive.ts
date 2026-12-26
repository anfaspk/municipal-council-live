import { afterRenderEffect, Directive, ElementRef, inject, input } from '@angular/core';
import { FRAME_SCOPE, FrameLoop } from './frame-loop.service';
import { Glide } from './glide';
import { reducedMotion } from './reduced-motion';

export function glideRows(rows: () => readonly unknown[] | null, rise: () => string): void {
  const host: HTMLElement = inject(ElementRef).nativeElement,
    frames = inject(FrameLoop),
    scope = inject(FRAME_SCOPE);
  let glide: Glide | null = null;
  afterRenderEffect(() => {
    if (!rows() || frames.isPaused(scope)) return;
    glide ??= new Glide(host, rise());
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('[data-id]'));
    glide.update(nodes, reducedMotion() || !!host.closest('.still'), () => 0.012);
  });
}

@Directive({ selector: '[mjGlide]' })
export class GlideDirective {
  readonly rows = input.required<readonly unknown[]>({ alias: 'mjGlide' });
  readonly glideRise = input.required<string>();

  constructor() {
    glideRows(this.rows, this.glideRise);
  }
}
