import { computed, Injectable, signal } from '@angular/core';
import { NO_RISES, Rises } from '../tv-slide.model';

@Injectable()
export class TvSlideState {
  readonly lit = signal<number | null>(null);
  order: () => readonly { id: number }[] = () => [];
  rises: () => Rises = () => NO_RISES;
  rose(id: number): { seq: number; n: number }[] {
    const { seq, by } = this.rises(),
      n = by.get(id);
    return n ? [{ seq, n }] : [];
  }
  readonly spot = computed(() => {
    const id = this.lit();
    return this.order().findIndex((w) => w.id === id);
  });
}
