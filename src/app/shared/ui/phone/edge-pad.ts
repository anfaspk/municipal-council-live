import { afterNextRender, DestroyRef, ElementRef, inject } from '@angular/core';

export function keepEdge(edge: 'start' | 'end'): void {
  const host: HTMLElement = inject(ElementRef).nativeElement,
    root = document.documentElement,
    prop = 'scroll-padding-block-' + edge;
  let ro: ResizeObserver | null = null;
  afterNextRender(() => {
    if (typeof ResizeObserver !== 'function' || host.closest('[data-scroller]')) return;
    ro = new ResizeObserver(([e]) =>
      root.style.setProperty(prop, Math.ceil(e?.borderBoxSize[0]?.blockSize ?? 0) + 'px'),
    );
    ro.observe(host);
  });
  inject(DestroyRef).onDestroy(() => {
    if (!ro) return;
    ro.disconnect();
    root.style.removeProperty(prop);
  });
}
