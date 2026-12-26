import {
  afterNextRender,
  computed,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { guard } from '../../../core/log/log';
import { DrawFocus } from '../../../core/screen/draw-focus';
import { NavHistory } from '../../../core/screen/nav-history';
import { ScreenState } from '../../../core/screen/screen.state';
import { CountStore } from '../../../data/count.store';
import { CEvent } from '../../../domain/count/count';
import { clockStr, name } from '../../../domain/format';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { screenKey } from '../../../shared/motion/screen-keys';
import { trapTab } from '../../../shared/ui/focus-trap';
import { COUNT_TV_PREFS, loadTvPrefs, saveTvPrefs } from '../../../shared/ui/tv-prefs';
import { EventPacer, PacedEvent } from '../event-pacer';
import { handOffToWinners } from '../wall-handoff';
import { WallMemo } from '../wall-memo';
import { cf } from './cf-strings';
import { CfWalk } from './cf-walk';
import { NAT, type Place, placeKey, placeOf, siblingOf, upOf } from './count-flow.model';
import { CountView } from './count.view';

const KEEP = 30;
export interface CfLine {
  id: number;
  t: string;
  text: string;
  st: string;
}

@Directive()
export abstract class CountScreen {
  protected readonly view = inject(CountView);
  protected readonly screen = inject(ScreenState);
  protected readonly store = inject(CountStore);
  protected readonly nav = inject(NavHistory);
  private readonly focus = inject(DrawFocus);
  private readonly memo = inject(WallMemo);
  protected readonly host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly injector = inject(Injector);
  private readonly clock = inject(ServerClock);
  protected readonly counting = this.clock.counting;
  protected readonly unknown = this.clock.unknown;

  protected readonly label = cf('cfLabel');
  protected readonly isOpen = signal(false);
  protected readonly lines = signal<CfLine[]>([]);
  protected readonly say = signal('');
  private readonly prefs = loadTvPrefs(COUNT_TV_PREFS);
  protected readonly secs = signal(this.prefs.sec);
  protected readonly secsList = COUNT_TV_PREFS.seconds;
  protected readonly osStill = signal(reducedMotion());
  protected readonly still = signal(this.prefs.still || reducedMotion());
  protected readonly place = this.view.place;
  protected readonly walk = new CfWalk((p) => this.go(p, 'walk'), this.store);
  protected abstract readonly head: string;
  protected readonly crumbs = computed(() => {
    const g = this.view.gov(),
      w = this.view.wil();
    return { up: w ? name(g) : cf('cfOman'), here: w ? name(w) : name(g) };
  });
  private lineN = 0;
  private stopNav: (() => void) | null = null;
  private base: Place = NAT;
  protected readonly pacer = new EventPacer(
    () => this.store.every(),
    (e) => ({ ...e, gov: this.store.gov(e.gov.id) ?? e.gov, w: this.store.wilById(e.w.id) ?? e.w }),
    (ev) => guard('count flow ' + ev.type, () => this.paced(ev)),
  );

  constructor() {
    handOffToWinners();
    effect(() => {
      const on = this.screen.is('wall');
      untracked(() => (on ? this.open() : this.shut()));
    });
    this.store.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'poll' && this.isOpen()) this.pacer.deliver(e.events, e.complete);
    });
    effect(() => {
      const p = this.place();
      if (this.isOpen())
        untracked(() => {
          this.store.focus(p.k === 'nat' ? null : p.gid);
          this.store.want(p.k === 'wil' ? p.wid : null, true);
        });
    });
    effect(() => {
      const p = this.place(),
        r = this.screen.region();
      if (!this.isOpen()) return;
      const wil = p.k === 'wil' && !this.walk.on() ? p.wid : null;
      untracked(() => this.screen.countAddress(wil !== null && p.k === 'wil' ? p.gid : r, wil));
    });
    inject(DestroyRef).onDestroy(() => {
      const p = this.place();
      if (this.isOpen() && p.k === 'wil') this.memo.keep({ key: p.gid, wid: p.wid, paused: false });
      this.store.stop(this);
      this.pacer.stop();
      this.walk.stop();
      this.stopNav?.();
    });
  }

  protected abstract reset(): void;

  private open(): void {
    this.osStill.set(reducedMotion());
    this.still.set(this.prefs.still || reducedMotion());
    this.reset();
    this.isOpen.set(true);
    this.store.start(this, true);
    this.stopNav = this.nav.listen('level', () => this.popped());
    const back = this.focus.takeBack()?.id ?? this.memo.take()?.wid,
      link = this.screen.takeBootWil(),
      w = back ? this.store.wilById(back) : null,
      r = this.screen.region();
    this.place.set(
      w
        ? { k: 'wil', gid: w.gid, wid: w.id }
        : link
          ? { k: 'wil', gid: link.gov, wid: link.wil }
          : r !== 'nat'
            ? { k: 'gov', gid: r }
            : NAT,
    );
    if (link && !w) this.screen.visitRegion(link.gov);
    this.base = this.nav.top === 'level' ? NAT : this.place();
    afterNextRender(() => this.host.focus({ preventScroll: true }), { injector: this.injector });
  }
  private shut(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.store.stop(this);
    this.pacer.stop();
    this.walk.stop();
    this.reset();
    this.stopNav?.();
    this.stopNav = null;
    this.nav.back('level');
  }


  protected go(p: Place, how: 'down' | 'side' | 'walk' | 'pop'): void {
    this.place.set(p);
    if (how === 'down') this.nav.push('level', { cf: placeKey(p) }, location.href);
    else if (how === 'side' && this.nav.top === 'level')
      this.nav.replace({ cf: placeKey(p) }, location.href);
    else if (how === 'side') this.base = p;
    if (how !== 'walk') {
      this.screen.setRegion(p.k === 'nat' ? 'nat' : p.gid);
      this.walk.stop();
    }
    this.say.set(this.placeName(p));
    afterNextRender(
      () => {
        this.toTop();
        if (how !== 'walk')
          this.host.querySelector<HTMLElement>(this.head)?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  protected toTop(): void {
    this.host.querySelector('.cf-scroll')?.scrollTo({ top: 0 });
  }
  protected toGov(gid: string): void {
    this.go({ k: 'gov', gid }, 'down');
  }
  protected toWil(wid: number): void {
    const w = this.store.wilById(wid);
    if (w) this.go({ k: 'wil', gid: w.gid, wid }, 'down');
  }
  protected pickWil(wid: number): void {
    const w = this.store.wilById(wid);
    if (!w) return;
    if (this.place().k === 'wil') this.go({ k: 'wil', gid: w.gid, wid }, 'side');
    else this.toWil(wid);
  }
  protected up(): void {
    const p = this.place();
    if (p.k === 'nat') return this.screen.leave('wall');
    if (this.nav.top === 'level' && this.nav.state['cf'] === placeKey(p)) history.back();
    else this.go(upOf(p), 'side');
  }
  protected sibling(step: 1 | -1): void {
    const s = siblingOf(this.store.govs, this.place(), step);
    if (s) this.go(s, 'side');
  }
  private popped(): void {
    const level = this.nav.top === 'level';
    this.go(level ? placeOf(this.nav.state['cf'], this.store) : this.base, 'pop');
  }
  private placeName(p: Place): string {
    if (p.k === 'nat') return cf('cfOman');
    if (p.k === 'gov') return name(this.store.gov(p.gid));
    return name(this.store.wilById(p.wid));
  }


  protected toDraw(): void {
    const w = this.view.wil();
    if (!w) return;
    this.focus.open(w);
    this.screen.show('draw');
  }
  protected play(): void {
    if (this.walk.on()) return this.walk.stop();
    this.walk.start(this.store.govs, this.secs(), this.place());
  }
  protected setSecs(s: number): void {
    this.secs.set(s);
    this.prefs.sec = s;
    saveTvPrefs(this.prefs, COUNT_TV_PREFS);
    this.walk.retime(this.store.govs, s);
  }
  protected setStill(on: boolean): void {
    if (this.osStill()) return;
    this.still.set(on);
    this.prefs.still = on;
    saveTvPrefs(this.prefs, COUNT_TV_PREFS);
  }

  private paced(ev: PacedEvent): void {
    if (!('e' in ev)) return;
    const text = this.lineOf(ev.type, ev.e);
    if (!text) return;
    const line: CfLine = {
      id: ++this.lineN,
      t: clockStr(this.clock.now()),
      text,
      st: ev.type === 'lead' ? 'count' : ev.e.w.st,
    };
    this.lines.update((l) => [line, ...l].slice(0, KEEP));
  }
  private lineOf(type: string, e: CEvent): string {
    const w = name(e.w);
    if (type === 'lead' && e.inC) return cf('cfActLead', { c: name(e.inC), w });
    if (type === 'declare') return cf('cfActDecl', { w });
    if (type !== 'status') return '';
    return e.to === 'count'
      ? cf('cfActCount', { w })
      : e.to === 'pend'
        ? cf('cfActPend', { w })
        : e.to === 'decl'
          ? cf('cfActDecl', { w })
          : '';
  }

  protected abstract covered(): boolean;


  protected onKey(e: KeyboardEvent): void {
    if (!this.isOpen() || this.covered() || e.defaultPrevented) return;
    const el = e.target as Element | null;
    const a = screenKey(
      {
        key: e.key,
        keyCode: e.keyCode,
        onButton: !!el?.closest?.('button'),
        onField: !!el?.closest?.('select, input'),
      },
      'wall',
    );
    if (!a) return;
    if (a.type === 'tab') return trapTab(this.host, e, 'button, a[href], [tabindex="0"]');
    if (a.type === 'close') {
      e.preventDefault();
      return this.up();
    }
    if (a.type === 'play') {
      if (!this.walk.on()) return;
      e.preventDefault();
      return this.walk.toggle(a.pause);
    }
    if (a.type !== 'go') return;
    e.preventDefault();
    if (a.to === 'first') this.go(NAT, 'side');
    else if (a.to === 'next' || a.to === 'prev') this.sibling(a.to === 'next' ? 1 : -1);
  }
}
