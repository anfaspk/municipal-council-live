import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { t } from '../../../core/i18n/i18n';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { HourBaseStore } from '../../../data/hour-base.store';
import { TickerStore } from '../../../data/ticker.store';
import { TurnoutStore } from '../../../data/turnout.store';
import { hourStr } from '../../../domain/format';
import { listSep } from '../../../domain/locale';
import {
  omanHours,
  Race,
  RACE_THEN,
  raceOf,
  RaceHour,
  settledHours,
} from '../../../domain/stats/hour-race';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { flushStyle } from '../../../shared/motion/restart-animation';
import { FxService } from '../../../shared/ui/toast.service';
import { TPipe } from '../../../shared/ui/t.pipe';
import { ScreenUpdates } from '../../screens/screen-updates';
import { hrsRead, hrsView, verdict } from './insights-hours.model';
import { Scope } from './insights.model';

const STEP = 1500;
const HOLD = 6000;
const TOAST_MS = 8000;

@Component({
  selector: 'div.ix-hrs',
  imports: [TPipe],
  styleUrls: ['./insights-hours.scss'],
  template: `@let v = view();
    @if (v) {
      <div class="ix-hhd">
        <ul class="ix-hleg" aria-hidden="true">
          <li class="a"><i></i>{{ 'ixHrsNow' | t: { y: then } }}</li>
          <li class="b"><i></i>{{ 'ixHrsNow' | t: { y: yNow() } }}</li>
        </ul>
        <p class="ix-hled">{{ v.led }}</p>
      </div>
      <div
        class="ix-hchart"
        tabindex="0"
        role="group"
        data-keys
        [attr.aria-label]="'ixHrsChart' | t"
        (keydown)="key($event, v.last)"
        (pointermove)="point($event)"
        (pointerleave)="held = 0"
      >
        <div class="ix-hgrid" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <ol class="ix-hcols">
          @for (c of v.cols; track c.h; let i = $index) {
            <li
              class="ix-hg"
              [class.on]="i === at()"
              [class.run]="c.state === 'run'"
              [class.soon]="c.state === 'soon'"
              [attr.data-win]="c.win"
              [attr.data-i]="i"
              [attr.aria-label]="c.aria"
              [style.--i]="i"
            >
              <span class="ix-hb a" [style.--k]="c.ka"></span
              ><span class="ix-hb b" [style.--k]="c.kb"></span>
              <i class="ix-hw" aria-hidden="true"></i>
            </li>
          }
        </ol>
        <div class="ix-hax" aria-hidden="true">
          @for (c of v.cols; track c.h) {
            <span class="mj-num">{{ c.tick }}</span>
          }
        </div>
        @if (v.note) {
          <p class="ix-hnote">{{ v.note }}</p>
        }
      </div>
      @if (read(); as r) {
        <p class="ix-hread" [attr.data-tone]="r.tone">
          <b>{{ r.range }}</b>
          <span class="a"><i></i><span class="mj-num">{{ r.then }}</span></span>
          <span class="b"><i></i><span class="mj-num">{{ r.now }}</span></span>
          <em>{{ r.say }}</em>
        </p>
      }
    }
    <span class="mj-sr" aria-live="polite">{{ sr() }}</span>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InsightsHoursComponent {
  readonly shownScope = input<Scope | null>(null);
  private readonly stats = inject(TurnoutStore);
  private readonly clock = inject(ServerClock);
  private readonly base = inject(HourBaseStore);
  private readonly fx = inject(FxService);
  private readonly ticker = inject(TickerStore);
  private readonly frames = inject(FrameLoop);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly then = RACE_THEN;
  protected readonly yNow = computed(() => Number(this.stats.year()) || 2026);
  private readonly gid = computed(() => this.shownScope()?.g?.apiId ?? null);
  private readonly race = computed<Race | null>(() => {
    const s = this.shownScope();
    return s ? raceOf(s.hours, this.base.hours(this.gid()), this.dayClock()) : null;
  });
  protected readonly view = computed(() => {
    const r = this.race();
    return r ? hrsView(r, this.yNow()) : null;
  });
  private readonly focus = signal(-1);
  protected readonly at = computed(() => {
    const f = this.focus();
    return f >= 0 ? f : (this.view()?.last ?? -1);
  });
  protected readonly read = computed(() => {
    const x = this.race()?.hours[this.at()];
    return x ? hrsRead(x, this.yNow()) : null;
  });
  protected readonly sr = signal('');
  protected held = 0;
  private shown = false;
  private told: Set<number> | null = null;

  constructor() {
    this.base.want(null);
    effect(() => {
      const g = this.gid();
      if (this.shownScope()) untracked(() => this.base.want(g));
    });
    const walk = setInterval(() => this.step(), STEP);
    inject(DestroyRef).onDestroy(() => clearInterval(walk));
    inject(ScreenUpdates)
      .now.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e.type === 'pull' || e.type === 'resume') this.tell();
      });
    afterNextRender(() => this.host.classList.add('ix-hin'));
  }

  private dayClock(): number {
    return this.clock.closed() ? 24 : omanHours(this.clock.now());
  }

  private step(): void {
    const on =
      !!this.host.closest('.ix-slide.on') &&
      !this.host.closest('.ix-held') &&
      !document.hidden &&
      !this.frames.isPaused('dashboard');
    const last = this.view()?.last ?? -1;
    if (!this.host.closest('.ix-slide.on')) {
      if (this.shown) this.focus.set(-1);
      this.shown = false;
      return;
    }
    if (!this.shown) {
      this.shown = true;
      this.replay();
      if (last >= 0) this.focus.set(Math.max(0, last - 5));
      return;
    }
    if (!on || performance.now() < this.held || last < 0) return;
    if (this.at() < last) this.focus.set(this.at() + 1);
  }
  private replay(): void {
    this.host.classList.remove('ix-hin');
    flushStyle(this.host);
    this.host.classList.add('ix-hin');
  }
  protected point(e: PointerEvent): void {
    const g = (e.target as Element).closest<HTMLElement>('.ix-hg');
    if (!g) return;
    this.held = performance.now() + HOLD;
    this.focus.set(Number(g.dataset['i']));
  }
  protected key(e: KeyboardEvent, last: number): void {
    const n = (this.view()?.cols.length ?? 1) - 1,
      at = this.at();
    const to =
      e.key === 'ArrowRight'
        ? at + 1
        : e.key === 'ArrowLeft'
          ? at - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? Math.max(0, last)
              : null;
    if (to === null) return;
    e.preventDefault();
    this.held = performance.now() + HOLD;
    this.focus.set(Math.max(0, Math.min(n, to)));
    const r = this.read();
    if (r) this.sr.set(r.range + listSep() + r.say);
  }

  private tell(): void {
    const then = this.base.hours(null);
    if (!then?.length || this.clock.phase() !== 'live') return;
    const clock = this.dayClock(),
      ready = settledHours(raceOf(this.stats.national().hours, then, clock), clock);
    if (!this.told) {
      this.told = new Set(ready.map((x) => x.h));
      return;
    }
    for (const x of ready) {
      if (this.told.has(x.h)) continue;
      this.told.add(x.h);
      this.notice(x);
    }
  }
  private notice(x: RaceHour): void {
    const yNow = this.yNow(),
      a = hourStr(x.h),
      b = hourStr(x.h + 1),
      title = t('ixHrsToast', { a, b }),
      sub = verdict(x, yNow);
    this.fx.toast({ icon: 'trend', title, sub, ms: TOAST_MS });
    this.ticker.note({
      kind: 'hour',
      at: this.clock.now(),
      from: x.h,
      win: x.win!,
      y: x.win === 'then' ? RACE_THEN : yNow,
      o: x.win === 'then' ? yNow : RACE_THEN,
      n: Math.abs(x.diff ?? 0),
    });
    const live = this.host.closest('.cc-dash')?.querySelector(':scope > .mj-sr');
    if (live) live.textContent = title + listSep() + sub;
  }
}
