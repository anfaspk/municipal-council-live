import { signal } from '@angular/core';
import { Loaded, PhotoMissing } from '../../../core/photo/photo-loader';
import { MIN_RETRY } from '../../../domain/photo/photo-health';
import { PhotoSource } from '../../../domain/photo/photo-ladder';
import { inMemory } from './photo-face';

export const LG_FADE = 600;

export interface LargeHost {
  load(sources: readonly PhotoSource[]): Promise<Loaded>;
  ready(key: string): string | null;
  bad(key: string): void;
  retain(url: string): void;
  release(url: string): void;
}

export class LargeFace {
  private readonly lg = signal<Loaded | null>(null);
  readonly got = this.lg.asReadonly();
  private readonly shown = signal(false);
  readonly on = this.shown.asReadonly();
  private readonly over = signal(false);
  readonly done = this.over.asReadonly();
  private readonly drawnNow = signal(false);
  readonly now = this.drawnNow.asReadonly();

  private sources: readonly PhotoSource[] = [];
  private gen = 0;
  private busy = false;
  private retryT: ReturnType<typeof setTimeout> | null = null;
  private fadeT: ReturnType<typeof setTimeout> | null = null;
  private held: string | null = null;

  constructor(private readonly photos: LargeHost) {}

  reset(s: readonly PhotoSource[]): void {
    this.stop();
    this.sources = s;
    const hit = s.length ? inMemory(this.photos, s) : null;
    if (hit) this.draw(hit, true);
  }

  want(): void {
    if (!this.sources.length || this.busy || this.retryT !== null || this.lg()) return;
    const g = this.gen;
    this.busy = true;
    this.photos.load(this.sources).then(
      (l) => {
        if (g !== this.gen) return;
        this.busy = false;
        this.draw(l, false);
      },
      (e: unknown) => {
        if (g !== this.gen) return;
        this.busy = false;
        this.later(e instanceof PhotoMissing ? e.retryIn : MIN_RETRY);
      },
    );
  }

  wake(): void {
    if (this.retryT === null) return;
    this.clearRetry();
    this.want();
  }

  loaded(img: EventTarget | null): void {
    const url = this.lg()?.url;
    if (!url || !(img instanceof HTMLImageElement) || img.getAttribute('src') !== url) return;
    const show = (): void => {
      if (this.lg()?.url !== url) return;
      this.shown.set(true);
      if (this.over() || this.fadeT !== null) return;
      this.fadeT = setTimeout(
        () => {
          this.fadeT = null;
          this.over.set(true);
        },
        this.drawnNow() ? 0 : LG_FADE,
      );
    };
    if (typeof img.decode === 'function') img.decode().then(show, show);
    else show();
  }

  failed(): void {
    const l = this.lg();
    if (!l) return;
    this.photos.bad(l.key);
    this.clearFade();
    this.hold(null);
    this.lg.set(null);
    this.shown.set(false);
    this.over.set(false);
    this.drawnNow.set(false);
    this.later(MIN_RETRY);
  }

  stop(): void {
    this.gen++;
    this.busy = false;
    this.clearRetry();
    this.clearFade();
    this.hold(null);
    this.lg.set(null);
    this.shown.set(false);
    this.over.set(false);
    this.drawnNow.set(false);
  }

  private draw(l: Loaded, now: boolean): void {
    this.hold(l.url);
    this.lg.set(l);
    this.drawnNow.set(now);
    if (now) this.shown.set(true);
  }

  private hold(url: string | null): void {
    if (this.held === url) return;
    if (this.held) this.photos.release(this.held);
    if (url) this.photos.retain(url);
    this.held = url;
  }

  private later(ms: number): void {
    this.clearRetry();
    this.retryT = setTimeout(() => {
      this.retryT = null;
      this.want();
    }, ms);
  }

  private clearRetry(): void {
    if (this.retryT !== null) clearTimeout(this.retryT);
    this.retryT = null;
  }

  private clearFade(): void {
    if (this.fadeT !== null) clearTimeout(this.fadeT);
    this.fadeT = null;
  }
}
