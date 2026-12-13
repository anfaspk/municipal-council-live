import { computed, DestroyRef, effect, inject, Signal, signal, untracked } from '@angular/core';
import { Loaded, PhotoMissing } from '../../../core/photo/photo-loader';
import { Photos } from '../../../core/photo/photos.service';
import { MIN_RETRY } from '../../../domain/photo/photo-health';
import {
  LARGE,
  PhotoPaths,
  PhotoRole,
  PhotoSource,
  sameSources,
  sizesFor,
} from '../../../domain/photo/photo-ladder';
import { FaceState, inMemory, SHIMMER } from './photo-face';
import type { LargeFace } from './photo-large';

export type { FaceState } from './photo-face';

const NO_SOURCES: readonly PhotoSource[] = Object.freeze([]);
let largeModule: Promise<typeof import('./photo-large')> | null = null;

export class PhotoFace {
  private readonly photos = inject(Photos);
  readonly sources: Signal<readonly PhotoSource[]>;
  private readonly lgSources: Signal<readonly PhotoSource[]>;
  private readonly lg = signal<LargeFace | null>(null);
  readonly large = this.lg.asReadonly();
  private readonly st = signal<'wait' | 'late' | 'shown'>('wait');
  readonly state = computed<FaceState>(() =>
    this.sources().length ? (this.large()?.on() ? 'shown' : this.st()) : 'none',
  );
  private readonly got = signal<Loaded | null>(null);
  readonly url = computed(() => this.got()?.url ?? null);
  readonly drawn = computed(() => {
    const lg = this.large();
    return (lg?.on() ? lg.got()?.url : null) ?? this.url();
  });
  private readonly drawnNow = signal(false);
  readonly now = computed(() => {
    const lg = this.large();
    return lg?.on() ? lg.now() : this.drawnNow();
  });

  private cur: readonly PhotoSource[] | null = null;
  private lgCur: readonly PhotoSource[] | null = null;
  private gone = false;
  private ver = -1;
  private gen = 0;
  private busy = false;
  private errs = 0;
  private retryT: ReturnType<typeof setTimeout> | null = null;
  private lateT: ReturnType<typeof setTimeout> | null = null;
  private held: string | null = null;
  private best: readonly PhotoSource[] = [];
  private upBusy = false;
  private upT: ReturnType<typeof setTimeout> | null = null;

  constructor(pics: () => PhotoPaths | null | undefined, role: () => PhotoRole) {
    this.sources = computed(
      () => this.photos.sources(pics(), sizesFor(role(), this.photos.sharp())),
      { equal: sameSources },
    );
    this.lgSources = computed(
      () =>
        this.photos.large && role() === 'card' ? this.photos.sources(pics(), LARGE) : NO_SOURCES,
      { equal: sameSources },
    );
    effect(() => {
      const s = this.sources(),
        ls = this.lgSources(),
        lg = this.large(),
        v = this.photos.version();
      untracked(() => {
        const woke = s !== this.cur || v !== this.ver;
        this.ver = v;
        if (lg && ls !== this.lgCur) {
          this.lgCur = ls;
          lg.reset(ls);
        } else if (woke) lg?.wake();
        if (woke) this.wake(s);
        if (this.st() === 'shown' || this.retryT !== null) lg?.want();
      });
    });
    if (this.photos.large)
      void (largeModule ??= import('./photo-large')).then((m) => {
        if (!this.gone) this.lg.set(new m.LargeFace(this.photos));
      });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  loaded(img: EventTarget | null): void {
    const url = this.url();
    if (!url || !(img instanceof HTMLImageElement) || img.getAttribute('src') !== url) return;
    const show = (): void => {
      if (this.url() !== url) return;
      this.errs = 0;
      this.clearLate();
      this.st.set('shown');
      this.large()?.want();
    };
    if (typeof img.decode === 'function') img.decode().then(show, show);
    else show();
  }

  failed(src?: string | null): void {
    const lg = this.large();
    if (src && lg && src === lg.got()?.url) {
      lg.failed();
      return;
    }
    const l = this.got();
    if (!l) return;
    this.photos.bad(l.key);
    const back = this.cur ? inMemory(this.photos, this.cur) : null;
    if (back) {
      this.clearUp();
      this.upT = setTimeout(() => {
        this.upT = null;
        this.upgrade();
      }, MIN_RETRY);
      this.show(back, true);
      return;
    }
    this.show(null);
    this.waitAgain();
    if (++this.errs > 1) this.later(MIN_RETRY);
    else this.attempt();
  }

  private wake(s: readonly PhotoSource[]): void {
    if (s !== this.cur) {
      this.cur = s;
      this.best = s.filter((x) => x.size === s[0]?.size);
      this.gen++;
      this.busy = false;
      this.upBusy = false;
      this.errs = 0;
      this.clearRetry();
      this.clearUp();
      if (!s.length) {
        this.show(null);
        this.clearLate();
        this.st.set('wait');
        return;
      }
      const hit = inMemory(this.photos, s);
      if (hit) {
        this.show(hit, true);
        return;
      }
      this.show(null);
      if (this.st() !== 'late' && this.lateT === null) {
        this.st.set('wait');
        this.startLate();
      }
      this.attempt();
      return;
    }
    if (this.upT !== null) {
      this.clearUp();
      this.upgrade();
      return;
    }
    if (!s.length || this.st() === 'shown' || this.busy || this.got()) return;
    this.clearRetry();
    this.attempt();
  }

  private attempt(): void {
    const g = this.gen,
      s = this.cur;
    if (!s?.length) return;
    this.busy = true;
    this.photos.load(s).then(
      (l) => {
        if (g !== this.gen) return;
        this.busy = false;
        this.show(l);
      },
      (e: unknown) => {
        if (g !== this.gen) return;
        this.busy = false;
        this.later(e instanceof PhotoMissing ? e.retryIn : MIN_RETRY);
        this.large()?.want();
      },
    );
  }

  private later(ms: number): void {
    this.clearRetry();
    this.retryT = setTimeout(() => {
      this.retryT = null;
      this.attempt();
    }, ms);
  }

  private show(l: Loaded | null, now = false): void {
    if (this.held && this.held !== l?.url) {
      this.photos.release(this.held);
      this.held = null;
    }
    if (l && this.held !== l.url) {
      this.photos.retain(l.url);
      this.held = l.url;
    }
    this.got.set(l);
    this.drawnNow.set(!!l && now);
    if (l && now) {
      this.clearLate();
      this.st.set('shown');
      this.large()?.want();
    }
    if (l && !this.best.some((b) => b.key === l.key)) this.upgrade();
    else this.clearUp();
  }

  private upgrade(): void {
    if (this.upBusy || this.upT !== null || !this.best.length) return;
    const g = this.gen;
    this.upBusy = true;
    this.photos.load(this.best).then(
      (l) => {
        if (g !== this.gen) return;
        this.upBusy = false;
        if (this.got()) this.show(l, this.st() === 'shown');
      },
      (e: unknown) => {
        if (g !== this.gen) return;
        this.upBusy = false;
        if (!this.got()) return;
        this.upT = setTimeout(
          () => {
            this.upT = null;
            this.upgrade();
          },
          e instanceof PhotoMissing ? e.retryIn : MIN_RETRY,
        );
      },
    );
  }

  private clearUp(): void {
    if (this.upT !== null) clearTimeout(this.upT);
    this.upT = null;
  }

  private waitAgain(): void {
    if (this.st() !== 'shown') return;
    this.st.set('wait');
    this.startLate();
  }

  private startLate(): void {
    this.clearLate();
    this.lateT = setTimeout(() => {
      this.lateT = null;
      if (this.st() === 'wait') this.st.set('late');
    }, SHIMMER);
  }

  private clearLate(): void {
    if (this.lateT !== null) clearTimeout(this.lateT);
    this.lateT = null;
  }

  private clearRetry(): void {
    if (this.retryT !== null) clearTimeout(this.retryT);
    this.retryT = null;
  }

  private stop(): void {
    this.gen++;
    this.gone = true;
    this.large()?.stop();
    this.clearRetry();
    this.clearUp();
    this.clearLate();
    if (this.held) this.photos.release(this.held);
    this.held = null;
  }
}
