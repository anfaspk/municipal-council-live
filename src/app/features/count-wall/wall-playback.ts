import { reducedMotion } from '../../shared/motion/reduced-motion';
import { SlideClock } from '../../shared/motion/slide-clock';
import { COUNT_TV_PREFS, loadTvPrefs, saveTvPrefs } from '../../shared/ui/tv-prefs';

export interface PlaybackHost {
  tv(): HTMLElement | null;
  render(): void;
}

export class WallPlayback {
  readonly clock = new SlideClock();
  paused = false;
  private readonly pref = loadTvPrefs(COUNT_TV_PREFS);
  sec = this.pref.sec;
  still = false;
  private idleT?: ReturnType<typeof setTimeout>;

  constructor(private readonly h: PlaybackHost) {}

  sync(): void {
    const tv = this.h.tv();
    if (!tv) return;
    const go = tv.classList.contains('on') && !this.paused;
    if (go) this.clock.start();
    else this.clock.stop();
    tv.classList.toggle('tva-paused', this.paused);
    tv.classList.toggle('tva-hold', !this.paused && !go);
    this.h.render();
  }
  toggle(v?: boolean): void {
    this.paused = v == null ? !this.paused : !!v;
    this.sync();
    this.wake();
  }
  wake(): void {
    const tv = this.h.tv();
    if (!tv) return;
    tv.classList.remove('tva-idle');
    clearTimeout(this.idleT);
    this.idleT = setTimeout(() => {
      if (this.paused || !tv.classList.contains('on')) return;
      const a = document.activeElement;
      if (a && a !== tv && tv.contains(a) && a.matches && a.matches(':focus-visible')) return;
      tv.classList.add('tva-idle');
    }, 4000);
  }
  listen(tv: HTMLElement): void {
    for (const t of ['pointermove', 'pointerdown', 'focusin'] as const)
      tv.addEventListener(t, () => this.wake());
  }
  dockRoom(): void {
    const tv = this.h.tv(),
      w = tv?.querySelector<HTMLElement>('.tva-opts')?.offsetWidth;
    if (w) tv!.style.setProperty('--tva-ow', w + 'px');
  }
  setSec(v: number): void {
    this.sec = v;
    saveTvPrefs({ ...this.pref, sec: this.sec }, COUNT_TV_PREFS);
  }
  toggleStill(): boolean {
    if (reducedMotion()) return false;
    this.still = this.pref.still = !this.still;
    saveTvPrefs({ ...this.pref, sec: this.sec }, COUNT_TV_PREFS);
    return true;
  }
  initStill(): void {
    this.still = reducedMotion() || !!this.pref.still;
  }
  reset(): void {
    this.clock.reset();
    clearTimeout(this.idleT);
  }
  destroy(): void {
    this.reset();
  }
}
