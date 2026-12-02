import { computed, Injectable, signal } from '@angular/core';

@Injectable()
export class TvSlideState {
  readonly lit = signal<number | null>(null);
  order: () => readonly { id: number }[] = () => [];
  readonly spot = computed(() => {
    const id = this.lit();
    return this.order().findIndex((w) => w.id === id);
  });
}
