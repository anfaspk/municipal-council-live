import {
  afterNextRender,
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TurnoutStore } from '../../../data/turnout.store';
import { ScreenUpdates } from '../../screens/screen-updates';
import { t } from '../../../core/i18n/i18n';
import { BootFlag } from '../../../shared/motion/boot';
import { IconComponent } from '../../../shared/ui/icon.component';
import { FrameHandle, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { flushStyle, restartAnimation } from '../../../shared/motion/restart-animation';
import { TPipe } from '../../../shared/ui/t.pipe';
import { uid } from '../../../shared/ui/uid';
import { name } from '../../../domain/format';
import { CommandCenterState } from '../command-center.state';
import { InsightsAgesComponent } from './insights-ages.component';
import { moveInk, replayAges } from './insights-dom';
import { InsightsGenderComponent } from './insights-gender.component';
import { InsightsHoursComponent } from './insights-hours.component';
import {
  AgeView,
  ageView,
  agesOf,
  GenView,
  genView,
  Scope,
  WilView,
  wilView,
} from './insights.model';
import { InsightsWilayatComponent } from './insights-wilayat.component';
import { TouchHold } from '../../../shared/motion/touch-hold';
import { DigitsPipe } from '../../../shared/ui/format.pipes';

const HOURS = false;
const ALL_SLIDES = [
  { k: 'gen', t: 'ixGenT', s: 'ixGenS' },
  { k: 'wil', t: 'ixWilT', s: 'ixWilS' },
  { k: 'age', t: 'ixAgeT', s: 'ixAgeS' },
  { k: 'hrs', t: 'ixHrsT', s: 'ixHrsS' },
] as const;
const SLIDES = ALL_SLIDES.filter((s) => HOURS || s.k !== 'hrs');
const SLIDE_COUNT = SLIDES.length,
  EVERY = 10000,
  EVERY_FILL: KeyframeAnimationOptions = { duration: EVERY, fill: 'forwards' };
@Component({
  selector: 'div.ixw',
  imports: [
    IconComponent,
    InsightsAgesComponent,
    InsightsGenderComponent,
    InsightsHoursComponent,
    InsightsWilayatComponent,
    TPipe,
    DigitsPipe,
  ],
  host: { class: 'ix' },
  templateUrl: './insights.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsightsComponent implements AfterViewInit {
  protected readonly stats = inject(TurnoutStore);
  private readonly updates = inject(ScreenUpdates);
  protected readonly slides = SLIDES;
  protected readonly hours = HOURS;
  protected readonly u = uid('ix');
  protected readonly name = name;
  protected readonly state = inject(CommandCenterState);
  protected readonly scopeId = signal(this.state.side() || 'all');
  protected readonly scopeGov = computed(() => {
    const id = this.scopeId();
    return id !== 'all' ? this.stats.gov(id) : null;
  });
  protected readonly scopeName = computed(() => {
    const g = this.scopeGov();
    return g ? name(g) : t('ixOman');
  });
  protected readonly paused = this.state.held;
  protected readonly ppLabel = computed(() => t(this.paused() ? 'ixPlay' : 'ixPause'));
  protected readonly age = signal<AgeView | null>(null);
  protected readonly gen = signal<GenView | null>(null);
  protected readonly wil = signal<WilView | null>(null);
  protected readonly hrs = signal<Scope | null>(null);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly el: HTMLElement = inject(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly animate = inject(BootFlag).first;
  private readonly scopeEl = viewChild.required<ElementRef<HTMLElement>>('scope');
  private readonly srEl = viewChild.required<ElementRef<HTMLElement>>('sr');
  private readonly wilSlide = viewChild(InsightsWilayatComponent);
  private ready = false;
  private cur = 0;
  private busy = false;
  private dead = false;
  private clock: FrameHandle | null = null;
  private ro?: ResizeObserver;
  private onVis = () => this.sync();
  private bar: Animation | null = null;
  private covered = false;
  private hover = false;
  private focusIn = false;
  private swapT?: ReturnType<typeof setTimeout> | undefined;
  private inkK = -1;
  private readonly bT: Record<number, ReturnType<typeof setTimeout>> = {};
  private slideEls!: NodeListOf<HTMLElement>;
  private titleEls!: NodeListOf<HTMLElement>;
  private tabEls!: NodeListOf<HTMLElement>;
  private dock!: HTMLElement;
  constructor() {
    effect(() => {
      const g = this.state.side();
      untracked(() => {
        if (this.ready) this.setGov(g);
      });
    });
    this.destroyRef.onDestroy(() => {
      this.dead = true;
      this.ro?.disconnect();
      this.clock?.stop();
      this.bar?.cancel();
      clearTimeout(this.swapT);
      document.removeEventListener('visibilitychange', this.onVis);
    });
  }
  protected slideLabel = (i: number) => t('ixOf', { i: i + 1, n: SLIDE_COUNT, t: t(SLIDES[i]!.t) });
  ngAfterViewInit(): void {
    const el = this.el;
    this.slideEls = el.querySelectorAll('.ix-slide');
    this.titleEls = el.querySelectorAll('.ix-tt');
    this.tabEls = el.querySelectorAll('.ix-tab');
    this.dock = el.querySelector('.ix-dock')!;
    const card = el.closest('.mj-glass') || el;
    const hold = new TouchHold((on) => {
      this.hover = on;
      this.sync();
    });
    card.addEventListener('pointerenter', () => hold.on());
    card.addEventListener('pointerleave', (e) => hold.off(e as PointerEvent));
    el.addEventListener('focusin', () => {
      this.focusIn = true;
      this.sync();
    });
    el.addEventListener('focusout', (e) => {
      if (!el.contains((e as FocusEvent).relatedTarget as Node)) {
        this.focusIn = false;
        this.sync();
      }
    });
    document.addEventListener('visibilitychange', this.onVis);
    this.ro = new ResizeObserver(() => {
      if (this.inkK >= 0) this.ink(this.inkK, true);
    });
    this.ro.observe(this.dock);
    this.ready = true;
    this.updates.side.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((e) => {
      if (e.type === 'pull' || e.type === 'resume') this.update();
    });
    this.frames.once({
      write: () => {
        if (this.dead) return;
        this.take(0);
        this.rendered(() => {
          if (this.animate) this.buildIn(0);
          this.ink(0, true);
          if (!this.animate) this.slideEls[0]!.classList.add('ix-still');
          this.covered = this.frames.isPaused('dashboard');
          this.clock = this.frames.add(
            {
              paused: () => {
                this.covered = true;
                this.sync();
              },
              resumed: () => {
                this.covered = false;
                this.sync();
              },
            },
            'dashboard',
          );
          if (this.state.ixSlide()) this.go(this.state.ixSlide(), null);
          else this.startClock();
        });
      },
    });
  }
  private scope(): Scope {
    const n = this.stats.national(),
      id = this.scopeId(),
      g = id !== 'all' ? this.stats.gov(id) : null;
    return g
      ? { g, m: g.votedM, f: g.votedF, hours: g.hours, ages: g.ages }
      : {
          g: null,
          m: n.votedM,
          f: n.votedF,
          hours: n.hours,
          ages: agesOf(this.stats.govs()),
        };
  }
  private take(i: number): void {
    const k = SLIDES[i]!.k,
      s = this.scope();
    if (k === 'age') this.age.set(ageView(s));
    else if (k === 'gen') this.gen.set(genView(s));
    else if (k === 'hrs') this.hrs.set(s);
    else this.wil.set(wilView(s, this.stats.govs()));
  }
  private taken(i: number): boolean {
    return { gen: this.gen, wil: this.wil, age: this.age, hrs: this.hrs }[SLIDES[i]!.k]() !== null;
  }
  private rendered(fn: () => void): void {
    afterNextRender(
      () => {
        if (!this.dead) fn();
      },
      { injector: this.injector },
    );
  }
  private buildIn(i: number): void {
    const slide = this.slideEls[i]!;
    slide.classList.remove('ix-build', 'ix-still');
    flushStyle(slide);
    slide.classList.add(reducedMotion() ? 'ix-still' : 'ix-build');
    clearTimeout(this.bT[i]);
    this.bT[i] = setTimeout(() => slide.classList.remove('ix-build'), 2600);
    if (reducedMotion()) return;
    if (SLIDES[i]!.k === 'wil') this.wilSlide()?.countUp();
    else if (SLIDES[i]!.k === 'age') {
      const age = slide.querySelector<HTMLElement>('.ix-age');
      if (age) replayAges(age);
    }
  }
  private ink(k: number, instant?: boolean): void {
    moveInk(this.dock, this.tabEls[k]!, this.inkK < 0 ? null : this.tabEls[this.inkK]!, !!instant);
    this.inkK = k;
  }
  protected tabClick(e: Event): void {
    const tb = (e.target as Element).closest('.ix-tab');
    if (tb) this.go(Array.prototype.indexOf.call(this.tabEls, tb), true);
  }
  protected tabKey(e: KeyboardEvent): void {
    const rtl = getComputedStyle(this.el).direction === 'rtl',
      cur = this.cur;
    let k = cur;
    if (e.key === 'ArrowRight') k = cur + (rtl ? -1 : 1);
    else if (e.key === 'ArrowLeft') k = cur + (rtl ? 1 : -1);
    else if (e.key === 'Home') k = 0;
    else if (e.key === 'End') k = SLIDE_COUNT - 1;
    else return;
    e.preventDefault();
    this.go(k, true);
    this.tabEls[this.cur]!.focus();
  }
  protected pick(e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.setGov(v === 'all' ? null : v);
  }
  protected togglePause(): void {
    this.paused.set(!this.paused());
    this.sync();
    this.srEl().nativeElement.textContent = t(this.paused() ? 'ixPausedSr' : 'ixPlay');
  }

  private go(k: number, user: boolean | null): void {
    k = ((k % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;
    if (k === this.cur) return;
    const from = this.cur;
    this.state.ixSlide.set((this.cur = k));
    this.take(k);
    this.rendered(() => this.swap(from, k, user));
  }
  private swap(from: number, k: number, user: boolean | null): void {
    if (this.swapT !== undefined) {
      clearTimeout(this.swapT);
      this.swapT = undefined;
      this.finish();
    }
    const a = this.slideEls[from]!,
      b = this.slideEls[k]!;
    this.titleEls.forEach((tt, i) => {
      tt.classList.toggle('was', i === from);
      tt.classList.toggle('on', i === k);
    });
    this.tabEls.forEach((tb, i) => {
      tb.classList.toggle('on', i === k);
      tb.setAttribute('aria-selected', String(i === k));
      tb.tabIndex = i === k ? 0 : -1;
    });
    this.ink(k);
    if (user === null) b.classList.add('ix-still');
    else this.buildIn(k);
    b.removeAttribute('inert');
    b.removeAttribute('aria-hidden');
    a.setAttribute('inert', '');
    a.setAttribute('aria-hidden', 'true');
    if (user) this.srEl().nativeElement.textContent = this.slideLabel(k);
    a.classList.remove('on');
    b.classList.add('on');
    if (!reducedMotion()) {
      this.busy = true;
      this.swapT = setTimeout(() => {
        this.swapT = undefined;
        this.finish();
      }, 1250);
    }
    this.startClock();
  }
  private finish(): void {
    this.busy = false;
    this.slideEls.forEach((s, i) => s.classList.toggle('on', i === this.cur));
    this.titleEls.forEach((tt) => tt.classList.remove('was'));
    this.sync();
  }
  private running(): boolean {
    return (
      !this.paused() &&
      !this.hover &&
      !this.focusIn &&
      !this.busy &&
      !this.covered &&
      !document.hidden
    );
  }
  private startClock(): void {
    this.bar?.cancel();
    const prog = this.tabEls[this.cur]!.querySelector('.ix-prog b')!,
      bar = prog.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], EVERY_FILL);
    bar.onfinish = () => {
      if (bar === this.bar && !this.dead) this.go(this.cur + 1, false);
    };
    this.bar = bar;
    this.sync();
  }
  private sync(): void {
    const bar = this.bar;
    if (this.dead || !bar) return;
    const run = this.running();
    this.el.classList.toggle('ix-held', !run && !this.busy);
    if (run && bar.playState === 'paused') bar.play();
    else if (!run && bar.playState === 'running') {
      const at = bar.currentTime;
      bar.pause();
      bar.currentTime = at;
    }
  }
  private setGov(id: string | null): void {
    const v = id || 'all';
    if (v === this.scopeId()) return;
    this.scopeId.set(v);
    if (!reducedMotion()) restartAnimation(this.scopeEl().nativeElement, 'ix-pop');
    this.take(this.cur);
  }
  private update(): void {
    if (this.taken(this.cur)) this.take(this.cur);
  }
}
