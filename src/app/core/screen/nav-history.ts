import { DestroyRef, inject, Injectable } from '@angular/core';
import {
  afterBackOver,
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

const GO_WAIT = 600;

@Injectable({ providedIn: 'root' })
export class NavHistory {
  private stack = stackOf(history.state);
  private readonly owners = new Map<NavOwner, () => void>();
  private gone: NavOwner | null = null;
  private going: { on: NavOwner[]; own: object | null; then: (() => void)[] } | null = null;
  private goingT: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const pop = () => {
      const going = this.going;
      this.landed();
      const to = stackOf(history.state),
        p = popOf(this.stack, to),
        gone = this.gone;
      this.stack = to;
      this.gone = null;
      for (const o of ownersOf(p)) if (o !== gone) this.owners.get(o)?.();
      this.run(going);
    };
    addEventListener('popstate', pop);
    inject(DestroyRef).onDestroy(() => {
      removeEventListener('popstate', pop);
      clearTimeout(this.goingT);
    });
  }

  private landed(): void {
    clearTimeout(this.goingT);
    this.going = null;
  }
  private run(was: NavHistory['going']): void {
    const then = was?.then ?? [];
    while (then.length && !this.going) then.shift()!();
    if (then.length) this.going = { on: was!.on, own: was!.own, then: [...then] };
  }

  get state(): NavState {
    return this.going?.own ? asState(this.going.own) : asState(history.state);
  }
  get top(): NavOwner | null {
    if (this.going) return topOf(this.going.on);
    return topOf(this.stack);
  }
  listen(owner: NavOwner, popped: () => void): () => void {
    this.owners.set(owner, popped);
    return () => {
      if (this.owners.get(owner) === popped) this.owners.delete(owner);
    };
  }
  push(owner: NavOwner, own: object, url: string): void {
    const g = this.going;
    if (g) {
      g.on = [...g.on, owner];
      g.own = own;
      g.then.push(() => this.push(owner, own, url));
      return;
    }
    history.pushState(pushedState(history.state, owner, own), '', url);
    this.stack = stackOf(history.state);
  }
  replace(own: object, url: string): void {
    const g = this.going;
    if (g) {
      g.own = own;
      g.then.push(() => this.replace(own, url));
      return;
    }
    history.replaceState(replacedState(history.state, own), '', url);
  }
  back(owner: NavOwner): number {
    const g = this.going,
      on = g ? g.on : stackOf(history.state),
      n = backOver(on, owner);
    if (!n) return 0;
    if (g) {
      g.on = afterBackOver(on, n);
      g.own = {};
      g.then.push(() => this.back(owner));
      return n;
    }
    this.gone = this.owners.has(owner) ? null : owner;
    this.going = { on: afterBackOver(on, n), own: null, then: [] };
    this.goingT = setTimeout(() => {
      const was = this.going;
      this.landed();
      this.run(was);
    }, GO_WAIT);
    history.go(-n);
    return n;
  }
}
