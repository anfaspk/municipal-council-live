import { inject, Injectable, signal } from '@angular/core';
import { Leaving } from '../../../data/leaving';
import { TurnoutStore } from '../../../data/turnout.store';
import type { HoursLook, ListBy } from './stats.model';

@Injectable({ providedIn: 'root' })
export class StatsMemo {
  private readonly stats = inject(TurnoutStore);
  private readonly leaving = new Leaving<'places'>();
  readonly hours = signal<HoursLook>('3d');
  readonly by = signal<ListBy>('votes');
  readonly tables = {
    hours: signal<boolean | null>(false),
    ages: signal<boolean | null>(false),
    towers: signal<boolean | null>(false),
    list: signal<boolean | null>(false),
  };

  watch(wil: number | null, vil: number | null): void {
    this.leaving.stay('places');
    this.stats.watchWilayat(wil, vil !== null);
    this.stats.watchVillage(vil);
  }
  remade(): boolean {
    return this.leaving.has('places');
  }
  unwatch(): void {
    this.leaving.go('places', () => {
      this.stats.watchWilayat(null);
      this.stats.watchVillage(null);
    });
  }
}
