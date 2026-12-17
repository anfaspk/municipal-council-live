import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  untracked,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ScreenUpdates } from '../screens/screen-updates';

import { guard } from '../../core/log/log';
import { HorizonComponent } from '../../shared/ui/horizon.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LatticeComponent } from '../../shared/ui/lattice.component';
import { FRAME_SCOPE } from '../../shared/motion/frame-loop.service';
import { ClockJob } from '../../shared/motion/slide-clock';
import { reducedMotion } from '../../shared/motion/reduced-motion';

import { SegComponent } from '../../shared/ui/seg.component';
import { TvTPipe as TPipe } from '../../shared/ui/tv-t.pipe';

import { TvSlideComponent } from './slide/tv-slide.component';

import type { GovSlide, TvSlide } from './tv-slide.model';
import { stageBoxes } from './tv-boxes';
import { lang } from '../../domain/locale';
import { buildSlide, refreshSlide, slideKeys, SPLIT_GOV } from './tv-slide.model';
import { ViewportState } from '../../core/screen/viewport.state';

import { watchTvPointer } from './tv-pointer';

import { TvControls, EMPTY_FACE } from './tv-controls';
import { InterimStore } from '../../data/interim.store';
import { TvInterimTab } from './tv-interim-tab';
import { RemoteNav } from '../../shared/motion/remote-nav';
import { watchStageSwipe } from '../../shared/motion/stage-swipe';
import { TvWalk } from './tv-walk';
import { TvMemo } from './tv-memo';
import { INT_FROM, INT_STEP, interimDuration } from './tv-interim.model';
import { RegionPick } from '../../shared/ui/region-pick.component';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
@Component({
  selector: 'div.mj-tv',
  imports: [
    RegionPick,
    HorizonComponent,
    LatticeComponent,
    IconComponent,
    SegComponent,
    TPipe,
    TvSlideComponent,
    LangSwitchComponent,
  ],
  providers: [TvWalk, { provide: FRAME_SCOPE, useValue: 'tv' }],
  host: {
    tabindex: '-1',
    '[class.on]': 'isOpen()',
    '[class.tva-still]': 'still()',
    '[class.tva-paused]': 'paused()',
    '[class.tva-again]': 'again()',
    '[class.tva-hold]': 'held()',
    '[class.tva-idle]': 'idle()',
    '[class.tva-pinned]': 'pinned()',
    '[style.--tva-ow]': 'optsWidth()',
    '(document:keydown)': 'onKey($event)',
    '(click)': 'pick($event)',
  },
  templateUrl: './tv.component.html',
  styleUrls: ['./tv.scss', './tv-slides.scss', './tv-interim.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvComponent extends TvControls {
  private readonly updates = inject(ScreenUpdates);
  private readonly slideViews = viewChildren(TvSlideComponent);
  private readonly interim = inject(InterimStore);
  private readonly memo = inject(TvMemo);
  private readonly tabs = inject(TvInterimTab);
  private readonly inter = computed(() => this.interim.phase() === 'open');
  private readonly stays = computed(
    () => this.pinned() || (this.inter() && this.region() !== 'nat'),
  );
  private placed = '';
  private shownInter = false;
  private walkJobs: ClockJob[] = [];
  private readonly view = inject(ViewportState);
  private readonly boxes = computed(() => stageBoxes(this.view.layout(), lang() === 'en'), {
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });
  private order: readonly number[] = [];

  constructor() {
    super();
    inject(RemoteNav).zone({
      root: this.host,
      on: () => this.isOpen(),
      controls: () => this.host.querySelector('.tva-dock'),
      reveal: () => this.wake(),
    });
    watchTvPointer(this.host, {
      wake: () => this.wake(),
      dock: (over) => this.hold(this.hover, over),
    });
    watchStageSwipe(this.host, (s) => this.show(this.k() + s, true));
    this.updates.tv.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'pull' || e.type === 'resume') guard('tv refresh', () => this.refresh());
    });
    effect(() => {
      const r = this.region(),
        at = r + '|' + this.pinned();
      untracked(() => {
        if (!this.isOpen() || at === this.placed) return;
        this.placed = at;
        if (this.pinned()) this.paused.set(false);
        this.show(this.keyIndex(r), true);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.memo.paused = this.paused();
      this.clock.reset();
      clearTimeout(this.idleTimer);
    });
    effect(() => this.interim.watch(this, this.isOpen()));
    effect(() => {
      const now = this.inter();
      untracked(() => {
        if (now) this.tabs.open();
        if (!this.isOpen() || !this.keys().length || now === this.shownInter) return;
        this.show(now && this.region() !== 'nat' ? this.keyIndex(this.region()) : this.k());
      });
    });
    effect(() => {
      this.boxes();
      untracked(() => this.isOpen() && this.keys().length && this.show(this.k()));
    });
    effect(() => {
      const on = this.screen.is('tv');
      untracked(() => (on ? this.start() : this.stop()));
    });
  }

  private start(): void {
    const os = reducedMotion();
    this.opener = document.activeElement;
    this.faces.forEach((f) => f.set(EMPTY_FACE));
    this.active.set(-1);
    this.k.set(0);
    this.keys.set([]);
    this.paused.set(this.memo.key !== null && this.memo.paused);
    this.again.set(this.paused());
    this.hover.set(false);
    this.idle.set(false);
    this.osReduced.set(os);
    this.still.set(os || this.prefs.still);
    this.isOpen.set(true);
    this.placed = this.region() + '|' + this.pinned();
    const { key: from, lit, order } = this.memo;
    this.show(this.keyIndex(from ?? this.region()));
    this.wake();
    afterNextRender(
      () => {
        this.afterOpen();
        if (from !== null && lit !== null) this.light(lit, order);
      },
      { injector: this.injector },
    );
  }
  private stop(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.clock.reset();
    clearTimeout(this.idleTimer);
    this.opener = null;
    this.memo.clear();
    this.tabs.reset();
  }


  protected show(k: number, user = false): void {
    if (!this.isOpen()) return;
    const index = this.stats.index(),
      old = this.keys(),
      want = old.length ? old[mod(k, old.length)]! : null;
    if (!old.length || k === 0 || this.pinned()) this.keys.set(slideKeys(index));
    const keys = this.keys(),
      idx = want === null ? mod(k, keys.length) : Math.max(0, keys.indexOf(want));
    const seg = document.activeElement?.classList.contains('tva-seg') ?? false;
    const settled = this.paused(),
      face = this.active() === 0 ? 1 : 0;
    const slide = this.unpinned(this.build(keys, idx));
    this.shownInter = this.inter();
    const walk = this.shownInter && slide.kind === 'gov' ? slide : null;
    const dur = this.duration(slide);

    this.clock.reset();
    this.walkJobs = [];
    this.walkEnd = null;
    this.k.set(idx);
    if (user && slide.key !== this.memo.key) this.follow(slide.key);
    this.memo.keep(slide.key);
    this.faces[face].set({ slides: [slide], settled });
    this.active.set(face);
    this.walkHooks.onView.set(slide.uid);
    this.walkHooks.shown.update((n) => n + 1);
    this.updates.tvSwap(this.host.querySelectorAll('.tv-face')[face]);
    afterNextRender(
      () => {
        if (!settled && !this.still()) this.slideView(slide)?.countUp('show');
        this.restartProgress(dur);
        if (seg)
          this.host
            .querySelector<HTMLElement>('.tva-seg[aria-current]')
            ?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
    if (slide.kind === 'gov' && !settled) this.splitTimers(slide, dur, !walk);
    this.endJob = this.stays() ? null : this.clock.at(dur, () => this.show(this.k() + 1));
    if (walk) {
      if (settled)
        afterNextRender(() => this.slideView(walk)?.spotlight(walk.wilayat[0]?.id ?? null), {
          injector: this.injector,
        });
      this.walk(walk, walk.wilayat.map(idOf), 0, INT_FROM);
    }
    this.say(this.label(idx, true), user || settled);
    this.syncClock();
  }

  private follow(key: string): void {
    if (this.pinned()) return;
    this.placed = key + '|false';
    this.screen.setRegion(key);
  }

  private splitTimers(slide: GovSlide, dur: number, spot: boolean): void {
    const sp = SPLIT_GOV * 1000,
      view = () => this.slideView(slide);
    if (!this.still()) {
      this.clock.at(sp + 300, () => view()?.countUp('table'));
      this.clock.at(sp + 1300, () => view()?.countUp('labels'));
    }
    const n = slide.wilayat.length,
      id = (i: number) => slide.wilayat[i]?.id ?? null;
    if (!spot || this.still() || reducedMotion() || !n) return;
    const every = Math.max(900, Math.min(1600, (dur - sp - 3400) / (n + 1)));
    for (let i = 0; i <= n; i++)
      this.clock.at(sp + 2600 + i * every, () => view()?.spotlight(id(i)));
  }

  private walk(slide: GovSlide, order: readonly number[], from: number, at: number): void {
    this.walkJobs.forEach((j) => this.clock.cancel(j));
    this.order = this.memo.order = order;
    const n = order.length,
      light = (id: number) => {
        this.slideView(slide)?.spotlight(id);
        this.memo.lit = id;
      };
    this.walkJobs = order
      .slice(from)
      .map((id, i) => this.clock.at(at + i * INT_STEP, () => light(id)));
    const end = at + Math.max(1, n - from) * INT_STEP;
    this.walkEnd = end;
    if (this.endJob) {
      this.clock.retime(this.endJob, end);
      this.host
        .querySelector<HTMLElement>('.tva-seg[aria-current] i')
        ?.style.setProperty('--dur', end + 'ms');
    } else if (this.stays())
      this.walkJobs.push(
        this.clock.at(end, () => {
          this.restartProgress(n * INT_STEP);
          this.walk(slide, (this.walking()?.slide ?? slide).wilayat.map(idOf), 0, end);
        }),
      );
  }

  protected pick(e: MouseEvent): void {
    const el = e.target instanceof Element ? e.target.closest('[data-w]') : null;
    const w = this.walking()?.slide.wilayat[Number(el?.getAttribute('data-w'))];
    if (w && el?.closest('.tv-face.on')) this.light(w.id);
  }
  protected stepWil(step: 1 | -1): boolean {
    const cur = this.walking(),
      n = this.order.length;
    if (!cur || !n) return false;
    const at = Math.max(0, this.order.indexOf(cur.view.lit() ?? -1));
    this.light(this.order[(at + step + n) % n]!);
    return true;
  }
  private light(id: number, order = this.order): void {
    const cur = this.walking(),
      w = cur?.slide.wilayat.find((x) => x.id === id);
    if (!cur || !w) return;
    cur.view.spotlight(id);
    this.memo.lit = id;
    this.walk(cur.slide, order, order.indexOf(id) + 1, this.clock.now() + INT_STEP);
    this.say(w.name, true);
  }
  private walking(): { slide: GovSlide; view: TvSlideComponent } | null {
    const f = this.active(),
      slide = f === -1 ? null : this.faces[f]().slides[0],
      view = slide && this.slideView(slide);
    return this.shownInter && slide?.kind === 'gov' && view ? { slide, view } : null;
  }

  private build(keys: string[], idx: number): TvSlide {
    const st = this.stats;
    return buildSlide(keys, idx, st.index(), st.national(), st.done(), this.boxes());
  }
  private unpinned<S extends TvSlide>(slide: S): S {
    return this.stays() ? { ...slide, next: null } : slide;
  }
  protected keyIndex(key: string): number {
    const keys = this.keys().length ? this.keys() : slideKeys(this.stats.index());
    return Math.max(0, keys.indexOf(key));
  }

  private refresh(): void {
    const f = this.active(),
      face = f === -1 ? null : this.faces[f](),
      cur = face?.slides[0];
    if (!this.isOpen() || f === -1 || !face || !cur) return;
    const keys = this.keys(),
      idx = keys.indexOf(cur.key);
    if (idx < 0) return;
    const next = this.build(keys, idx);
    this.slideView(cur)?.live(!face.settled && !this.still());
    this.faces[f].set({ ...face, slides: [this.unpinned(refreshSlide(cur, next))] });
  }

  protected duration(slide: TvSlide): number {
    return slide.kind === 'gov' && this.inter()
      ? interimDuration(slide.wilayat.length)
      : this.secs() * 1000;
  }

  private slideView(slide: TvSlide): TvSlideComponent | undefined {
    return this.slideViews().find((v) => v.slide().uid === slide.uid);
  }
}
const idOf = (w: { id: number }): number => w.id;
const mod = (k: number, n: number): number => ((k % n) + n) % n;
