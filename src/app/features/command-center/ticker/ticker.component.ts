import {
  afterNextRender,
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
  ViewEncapsulation,
} from '@angular/core';
import { TextPart } from '../../../core/i18n/i18n';
import { ScreenState } from '../../../core/screen/screen.state';
import { Tick, TickerStore } from '../../../data/ticker.store';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { SlideClock } from '../../../shared/motion/slide-clock';
import { TouchHold } from '../../../shared/motion/touch-hold';
import { DigitsPipe } from '../../../shared/ui/format.pipes';
import { IconComponent } from '../../../shared/ui/icon.component';
import { starPoints } from '../../../shared/ui/ornament';
import { TPipe } from '../../../shared/ui/t.pipe';
import { tickerPages } from './ticker-pages';
import { tickWords } from './tick-words';

const EVERY = 8000;
const SWAP = 600;

interface Line {
  tick: Tick;
  parts: TextPart[];
}
interface Slot {
  key: number;
  lines: readonly Line[];
  move: 'in' | 'out' | null;
}

@Component({
  selector: 'footer.cc-ticker',
  imports: [IconComponent, TPipe, DigitsPipe],
  templateUrl: './ticker.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TickerComponent {
  readonly star = starPoints(12, 12, 11);
  private readonly store = inject(TickerStore);
  private readonly words = new WeakMap<Tick, TextPart[]>();
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly screen = inject(ScreenState);
  private readonly frames = inject(FrameLoop);
  private readonly shown = signal<readonly Tick[]>(this.store.ticks());
  private pending: readonly Tick[] = this.shown();
  private wasActive = false;
  readonly lines = computed(() =>
    this.shown()
      .filter((tick) => tick.kind !== 'final')
      .map((tick) => {
        let parts = this.words.get(tick);
        if (!parts) this.words.set(tick, (parts = tickWords(tick)));
        return { tick, parts };
      }),
  );
  readonly slots = signal<readonly Slot[]>([]);
  readonly page = signal(0);
  readonly count = signal(0);
  readonly flash = signal(-1);
  private ranges: number[][] = [];
  private size = { widths: [] as number[], sep: 0, room: 0 };
  private key = 0;
  private news = false;
  private readonly turn = new SlideClock();
  private covered = false;
  private hover = false;
  private dead = false;
  private swapT: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const ticks = this.store.ticks(),
        active = this.screen.is('dashboard');
      untracked(() => {
        this.pending = ticks;
        if (active && !this.wasActive) this.commit();
        this.wasActive = active;
      });
    });
    const onVis = () => this.sync();
    const hold = new TouchHold((on) => {
      this.hover = on;
      this.sync();
    });
    const enter = () => hold.on(),
      leave = (e: PointerEvent) => hold.off(e);
    this.host.addEventListener('pointerenter', enter);
    this.host.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', onVis);
    this.covered = this.frames.isPaused('dashboard');
    const cover = this.frames.add(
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
    let ro: ResizeObserver | undefined;
    afterNextRender(() => {
      const vp = this.host.querySelector('.vp');
      if (vp) {
        ro = new ResizeObserver(() => this.measure(false));
        ro.observe(vp);
      }
      void document.fonts?.ready.then(() => this.measure(false));
    });
    inject(DestroyRef).onDestroy(() => {
      this.dead = true;
      this.turn.reset();
      clearTimeout(this.swapT);
      hold.stop();
      cover.stop();
      ro?.disconnect();
      this.host.removeEventListener('pointerenter', enter);
      this.host.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', onVis);
    });
  }

  join(): void {
    this.pending = this.store.ticks();
    if (this.pending !== this.shown()) this.commit();
  }

  private commit(): void {
    if (!this.screen.is('dashboard')) return;
    const before = this.lines()[0]?.tick;
    this.shown.set(this.pending);
    const first = this.lines()[0]?.tick;
    this.news = !!first && first !== before && first === this.store.latest();
    this.measure(true);
  }

  private measure(fresh: boolean): void {
    afterNextRender(
      {
        earlyRead: () => {
          const ruler = this.host.querySelector<HTMLElement>('.tk-ruler');
          if (!ruler) return null;
          const cs = getComputedStyle(ruler);
          return {
            widths: [...ruler.querySelectorAll<HTMLElement>(':scope > .mj-tk')].map(
              (e) => e.offsetWidth + 1,
            ),
            sep: ruler.querySelector<HTMLElement>(':scope > .tk-sep')?.offsetWidth ?? 0,
            room:
              ruler.clientWidth -
              parseFloat(cs.paddingInlineStart) -
              parseFloat(cs.paddingInlineEnd),
          };
        },
        write: (m) => {
          if (!m || this.dead) return;
          const same =
            m.room === this.size.room &&
            m.sep === this.size.sep &&
            m.widths.join() === this.size.widths.join();
          this.size = m;
          if (fresh) this.layout(true);
          else if (!same) this.layout(false);
        },
      },
      { injector: this.injector },
    );
  }

  private layout(fresh: boolean): void {
    const { widths, sep, room } = this.size;
    this.ranges = tickerPages(widths, sep, room);
    this.count.set(this.ranges.length);
    if (fresh) {
      this.show(0, this.slots().length > 0);
      if (this.news) this.flash.set(this.key);
      this.news = false;
    } else {
      const i = Math.min(this.page(), Math.max(0, this.ranges.length - 1));
      this.page.set(i);
      this.slots.update((s) =>
        s.map((x) => (x.move === 'out' ? x : { ...x, lines: this.linesOf(i) })),
      );
    }
  }

  private linesOf(i: number): readonly Line[] {
    const lines = this.lines();
    return (this.ranges[i] ?? []).flatMap((k) => lines[k] ?? []);
  }

  private show(i: number, slide: boolean): void {
    clearTimeout(this.swapT);
    this.page.set(i);
    const slot: Slot = { key: ++this.key, lines: this.linesOf(i), move: slide ? 'in' : null };
    const old = this.slots().find((x) => x.move !== 'out');
    this.slots.set(slide && old ? [{ ...old, move: 'out' }, slot] : [{ ...slot, move: null }]);
    if (slide)
      this.swapT = setTimeout(() => {
        this.slots.update((s) =>
          s.filter((x) => x.move !== 'out').map((x) => ({ ...x, move: null })),
        );
      }, SWAP);
    this.turn.reset();
    this.turn.at(EVERY, () => this.next());
    this.sync();
  }

  private next(): void {
    if (this.dead) return;
    const n = this.count();
    if (this.page() + 1 >= n && this.pending !== this.shown()) this.commit();
    else if (n > 1) this.show((this.page() + 1) % n, true);
    else {
      this.turn.reset();
      this.turn.at(EVERY, () => this.next());
      this.sync();
    }
  }

  private sync(): void {
    if (this.dead) return;
    if (!this.covered && !this.hover && !document.hidden) this.turn.start();
    else this.turn.stop();
  }
}
