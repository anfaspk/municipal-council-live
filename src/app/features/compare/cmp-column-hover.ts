import { signal } from '@angular/core';
import { backArrow, forwardArrow } from '../../domain/locale';

/* The lit group of a column chart (ages, sex): the pointer over it, a tap, or the arrow keys
   along the reading direction. A touch keeps its group lit after the finger lifts. */
export class ColumnHover {
  readonly at = signal<number | null>(null);

  enter(i: number): void {
    this.at.set(i);
  }
  leave(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.at.set(null);
  }
  key(e: KeyboardEvent, n: number, axis: 'x' | 'y' | 'ltr' = 'x'): void {
    const i = this.at(),
      next = axis === 'y' ? 'ArrowDown' : axis === 'ltr' ? 'ArrowRight' : forwardArrow(),
      prev = axis === 'y' ? 'ArrowUp' : axis === 'ltr' ? 'ArrowLeft' : backArrow();
    const to =
      e.key === next
        ? Math.min(n - 1, (i ?? -1) + 1)
        : e.key === prev
          ? Math.max(0, (i ?? n) - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : e.key === 'Escape'
                ? null
                : undefined;
    if (to === undefined || !n) return;
    e.preventDefault();
    this.at.set(to);
  }
}

/* Where the tip of group i of n sits: after the group while its middle is in the first 60 % of
   the row, else before it; `a` is the group's edge the tip leans on, from the inline start. */
export function tipSide(i: number, n: number): { after: boolean; a: number } {
  const after = (i + 0.5) / n <= 0.6;
  return { after, a: after ? (i + 1) / n : i / n };
}
