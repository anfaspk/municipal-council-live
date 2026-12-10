import { signal } from '@angular/core';
import type Hls from 'hls.js';
import type { ErrorData, LevelLoadedData, LevelSwitchedData } from 'hls.js';
import { log } from '../../../core/log/log';
import { Quality, qualities, StreamStatus } from '../../../domain/stream';

const RETRY_MS = 15000;

export interface PlayerOptions {
  muted: boolean;
  autoplay: boolean;
  from?: number;
  quality?: number;
}

export class StreamPlayer {
  readonly status = signal<StreamStatus>('load');
  readonly playing = signal(false);
  readonly live = signal(false);
  readonly muted = signal(true);
  readonly volume = signal(1);
  readonly time = signal(0);
  readonly duration = signal(NaN);
  readonly qualities = signal<readonly Quality[]>([]);
  readonly pick = signal(0);
  readonly shown = signal(0);

  private hls: Hls | null = null;
  private retry?: ReturnType<typeof setTimeout>;
  private gone = false;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly src: string,
    private readonly opts: PlayerOptions,
  ) {
    this.pick.set(opts.quality ?? 0);
    video.muted = opts.muted;
    video.playsInline = true;
    video.preload = 'auto';
    this.muted.set(video.muted);
    this.volume.set(video.volume);
    const on = <K extends keyof HTMLMediaElementEventMap>(type: K, fn: () => void) => {
      video.addEventListener(type, fn);
      this.off.push(() => video.removeEventListener(type, fn));
    };
    on('playing', () => {
      this.status.set('ready');
      this.playing.set(true);
    });
    on('pause', () => this.playing.set(false));
    on('ended', () => this.playing.set(false));
    on('timeupdate', () => this.time.set(video.currentTime));
    on('durationchange', () => {
      this.duration.set(video.duration);
      if (!this.hls) this.live.set(video.duration === Infinity);
    });
    on('loadedmetadata', () => {
      if (this.status() === 'load' && !this.opts.autoplay) this.status.set('ready');
      const from = this.opts.from;
      if (from && !this.live() && Number.isFinite(video.duration) && from < video.duration)
        video.currentTime = from;
    });
    on('volumechange', () => {
      this.muted.set(video.muted);
      this.volume.set(video.volume);
    });
    on('error', () => {
      if (!this.hls) this.fail('stream: the video failed', video.error?.message);
    });
    void this.start();
  }

  private async start(): Promise<void> {
    this.status.set('load');
    const video = this.video;
    if (typeof MediaSource === 'undefined' && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = this.src;
      this.autoplay();
      return;
    }
    let Lib: typeof Hls;
    try {
      Lib = (await import('hls.js')).default;
    } catch (e) {
      return this.fail('stream: the player failed to load', e);
    }
    if (this.gone) return;
    if (!Lib.isSupported()) {
      this.status.set('error');
      log.once('stream:unsupported', 'stream: this browser cannot play HLS');
      return;
    }
    const hls = new Lib({
      enableWorker: false,
      capLevelToPlayerSize: !this.pick(),
      backBufferLength: 30,
      ...(this.opts.from ? { startPosition: this.opts.from } : {}),
    });
    this.hls = hls;
    hls.on(Lib.Events.LEVEL_LOADED, (_e, data: LevelLoadedData) =>
      this.live.set(data.details.live),
    );
    hls.on(Lib.Events.ERROR, (_e, data: ErrorData) => {
      if (!data.fatal) return;
      if (data.type === Lib.ErrorTypes.MEDIA_ERROR) return hls.recoverMediaError();
      this.fail('stream: ' + data.details, data.error);
    });
    hls.on(Lib.Events.LEVEL_SWITCHED, (_e, data: LevelSwitchedData) =>
      this.shown.set(hls.levels[data.level]?.height ?? 0),
    );
    hls.on(Lib.Events.MANIFEST_PARSED, () => {
      this.qualities.set(qualities(hls.levels));
      if (this.pick() && !hls.levels.some((l) => l.height === this.pick())) this.pick.set(0);
      this.level(this.pick());
      this.autoplay();
    });
    hls.loadSource(this.src);
    hls.attachMedia(video);
  }

  private autoplay(): void {
    if (this.opts.autoplay) this.play();
  }

  play(): void {
    this.video.play().catch(() => {
      this.playing.set(false);
      if (this.status() === 'load') this.status.set('ready');
    });
  }
  pause(): void {
    this.video.pause();
  }
  toggle(): void {
    if (this.video.paused) this.play();
    else this.pause();
  }
  setMuted(m: boolean): void {
    this.video.muted = m;
    if (!m && this.video.volume === 0) this.video.volume = 1;
  }
  setVolume(v: number): void {
    this.video.volume = Math.min(1, Math.max(0, v));
    this.video.muted = v === 0;
  }
  setQuality(height: number): void {
    this.pick.set(height);
    this.level(height);
  }
  private level(height: number): void {
    const hls = this.hls;
    if (!hls) return;
    hls.capLevelToPlayerSize = !height;
    const i = height ? hls.levels.findIndex((l) => l.height === height) : -1;
    if (height && i < 0) return;
    hls.nextLevel = i;
  }

  seek(share: number): void {
    const d = this.video.duration;
    if (Number.isFinite(d) && d > 0) this.video.currentTime = Math.min(1, Math.max(0, share)) * d;
  }
  get currentTime(): number {
    return this.video.currentTime;
  }

  private fail(text: string, detail?: unknown): void {
    if (this.gone) return;
    log.warn(text, detail);
    this.status.set('error');
    this.playing.set(false);
    this.teardown();
    clearTimeout(this.retry);
    this.retry = setTimeout(() => void this.start(), RETRY_MS);
  }

  private teardown(): void {
    this.hls?.destroy();
    this.hls = null;
    this.video.removeAttribute('src');
    this.video.load();
  }

  destroy(): void {
    this.gone = true;
    clearTimeout(this.retry);
    for (const f of this.off) f();
    this.video.pause();
    this.teardown();
  }
}
