import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { lang, onLangRead, useLang, type Lang } from '../../domain/locale';

let bound: (() => void) | null = null;

@Injectable({ providedIn: 'root' })
export class LangState {
  private readonly s = signal<Lang>(lang());
  readonly lang = this.s.asReadonly();
  private readonly told = new Set<() => void>();
  private readonly moved = signal(false);
  readonly switched = this.moved.asReadonly();

  constructor() {
    const read = (): void => void this.s();
    onLangRead((bound = read));
    inject(DestroyRef).onDestroy(() => {
      if (bound !== read) return;
      bound = null;
      onLangRead(null);
    });
  }

  follow(fn: () => void): void {
    this.told.add(fn);
    inject(DestroyRef).onDestroy(() => this.told.delete(fn));
  }

  set(l: Lang): void {
    const moved = l !== this.s();
    useLang(l);
    if (moved) {
      this.told.forEach((fn) => fn());
      this.moved.set(true);
    }
    this.s.set(l);
  }
}
