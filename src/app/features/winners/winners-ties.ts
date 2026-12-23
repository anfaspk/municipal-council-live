import { computed, DestroyRef, effect, inject, Injector, signal, untracked } from '@angular/core';
import type { CountStore } from '../../data/count.store';
import { hadTie } from '../../domain/count/result';

export class WinnersTies {
  private readonly store = signal<CountStore | null>(null);
  readonly wils = computed(() => {
    const m = new Map<number, boolean>(),
      s = this.store();
    if (s) for (const g of s.govs) for (const w of g.wil) if (hadTie(w)) m.set(w.id, w.drawn);
    return m;
  });
  readonly govs = computed(() => {
    const s = this.store();
    return new Set(s ? s.govs.filter((g) => g.wil.some(hadTie)).map((g) => g.id) : []);
  });

  constructor(open: () => boolean) {
    const injector = inject(Injector);
    let asked = false;
    effect(() => {
      const on = open(),
        s = this.store();
      untracked(() => {
        if (s) return on ? s.start(this) : s.stop(this);
        if (!on || asked) return;
        asked = true;
        void import('../../data/count.store').then(({ CountStore }) =>
          this.store.set(injector.get(CountStore)),
        );
      });
    });
    inject(DestroyRef).onDestroy(() => this.store()?.stop(this));
  }
}
