import { DestroyRef, inject, Injectable } from '@angular/core';
import {
  asState,
  backOver,
  type NavOwner,
  type NavState,
  ownersOf,
  popOf,
  pushedState,
  replacedState,
  stackOf,
  topOf,
} from './nav-history.model';

@Injectable({ providedIn: 'root' })
export class NavHistory {
  private stack = stackOf(history.state);
  private readonly owners = new Map<NavOwner, () => void>();
  private gone: NavOwner | null = null;

  constructor() {
    const pop = () => {
      const to = stackOf(history.state),
        p = popOf(this.stack, to),
        gone = this.gone;
      this.stack = to;
      this.gone = null;
      for (const o of ownersOf(p)) if (o !== gone) this.owners.get(o)?.();
    };
    addEventListener('popstate', pop);
    inject(DestroyRef).onDestroy(() => removeEventListener('popstate', pop));
  }

  get state(): NavState {
    return asState(history.state);
  }
  get top(): NavOwner | null {
    const i = this.gone ? this.stack.indexOf(this.gone) : -1;
    return topOf(i < 0 ? this.stack : this.stack.slice(0, i));
  }
  listen(owner: NavOwner, popped: () => void): () => void {
    this.owners.set(owner, popped);
    return () => {
      if (this.owners.get(owner) === popped) this.owners.delete(owner);
    };
  }
  push(owner: NavOwner, own: object, url: string): void {
    history.pushState(pushedState(history.state, owner, own), '', url);
    this.stack = stackOf(history.state);
  }
  replace(own: object, url: string): void {
    history.replaceState(replacedState(history.state, own), '', url);
  }
  back(owner: NavOwner): number {
    const n = backOver(stackOf(history.state), owner);
    if (n) {
      this.gone = this.owners.has(owner) ? null : owner;
      history.go(-n);
    }
    return n;
  }
}
