import {
  FRESH,
  Health,
  nextTry,
  onFailure,
  onMissing,
  onOnline,
  onSuccess,
  usable,
} from '../../domain/photo/photo-health';
import { PhotoSource } from '../../domain/photo/photo-ladder';
import { alarm } from './photo-alarm';
import { PhotoBox } from './photo-box';

export interface LoaderHost {
  fetch(url: string, init: { signal: AbortSignal }): Promise<Response>;
  now(): number;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  idle(fn: () => void): void;
  objectUrl(b: Blob): string;
  revoke(url: string): void;
}
export interface Loaded {
  key: string;
  url: string;
}

export const HEDGE = 3_000,
  TIMEOUT = 15_000,
  LG_KEEP = 80,
  WARM_MAX = 4;

export class PhotoMissing extends Error {
  constructor(readonly retryIn: number) {
    super('photo: no source answered');
    this.name = 'PhotoMissing';
  }
}

type Outcome = { ok: true; url: string } | { ok: false };
interface Flight {
  readonly done: Promise<Outcome>;
  readonly ctrl: AbortController;
  users: number;
}
interface Kept {
  url: string;
  lg: boolean;
}

export class PhotoLoader {
  private h: Health = FRESH;
  private readonly mem = new Map<string, Kept>();
  private readonly flights = new Map<string, Flight>();
  private readonly held = new Map<string, number>();
  private readonly queue: (readonly PhotoSource[])[] = [];
  private warming = 0;
  private alarmed = false;

  readonly health = (): Health => this.h;

  constructor(
    private readonly host: LoaderHost,
    private readonly box: PhotoBox,
    private readonly onReady: (key: string) => void = () => undefined,
  ) {}

  ready(key: string): string | null {
    const k = this.mem.get(key);
    if (!k) return null;
    this.touch(key, k);
    return k.url;
  }

  load(sources: readonly PhotoSource[]): Promise<Loaded> {
    return this.get(sources).catch((e: unknown) => {
      const key = sources[0]?.key;
      if (e instanceof PhotoMissing && key) this.report((a) => a.allDown(key, e.retryIn));
      throw e;
    });
  }

  private async get(sources: readonly PhotoSource[]): Promise<Loaded> {
    const hit = this.fromMemory(sources);
    if (hit) return hit;
    const seen = new Set<string>();
    for (const s of sources) {
      if (seen.has(s.key)) continue;
      seen.add(s.key);
      const blob = await this.box.get(s.key);
      const again = this.fromMemory(sources);
      if (again) return again;
      if (blob) return { key: s.key, url: this.keep(s.key, blob) };
    }
    return this.fromNetwork(sources);
  }

  bad(key: string): void {
    const k = this.mem.get(key);
    if (k) {
      this.mem.delete(key);
      this.held.delete(k.url);
      this.host.revoke(k.url);
    }
    void this.box.drop(key);
  }

  warm(lists: readonly (readonly PhotoSource[])[], opts: { saveData: boolean }): void {
    if (opts.saveData) return;
    for (const l of lists) if (l.length && !this.known(l)) this.queue.push(l);
    this.pump();
  }

  online(): void {
    this.h = onOnline(this.h);
  }

  retain(url: string): void {
    this.held.set(url, (this.held.get(url) ?? 0) + 1);
  }
  release(url: string): void {
    const n = (this.held.get(url) ?? 0) - 1;
    if (n > 0) this.held.set(url, n);
    else {
      this.held.delete(url);
      this.trim();
    }
  }

  private report(fn: Parameters<typeof alarm>[0]): void {
    this.alarmed = true;
    alarm(fn);
  }

  private fromMemory(sources: readonly PhotoSource[]): Loaded | null {
    for (const s of sources) {
      const url = this.ready(s.key);
      if (url) return { key: s.key, url };
    }
    return null;
  }

  private known(l: readonly PhotoSource[]): boolean {
    return l.some((s) => this.mem.has(s.key) || this.flights.has(s.url));
  }

  private pump(): void {
    while (this.warming < WARM_MAX && this.queue.length) {
      const l = this.queue.shift()!;
      if (this.known(l)) continue;
      this.warming++;
      this.get(l)
        .catch(() => undefined)
        .finally(() => {
          this.warming--;
          this.host.idle(() => this.pump());
        });
    }
  }

  private keep(key: string, blob: Blob): string {
    const old = this.mem.get(key);
    if (old) return old.url;
    const url = this.host.objectUrl(blob);
    this.mem.set(key, { url, lg: key.startsWith('lg/') });
    this.trim();
    this.onReady(key);
    return url;
  }

  private touch(key: string, k: Kept): void {
    if (!k.lg) return;
    this.mem.delete(key);
    this.mem.set(key, k);
  }

  private trim(): void {
    let lg = 0;
    for (const k of this.mem.values()) if (k.lg) lg++;
    for (const [key, k] of this.mem) {
      if (lg <= LG_KEEP) return;
      if (!k.lg || this.held.has(k.url)) continue;
      this.mem.delete(key);
      this.host.revoke(k.url);
      lg--;
    }
  }

  private fromNetwork(sources: readonly PhotoSource[]): Promise<Loaded> {
    return new Promise<Loaded>((resolve, reject) => {
      let next = 0,
        settled = false;
      const running = new Map<PhotoSource, { f: Flight; hedge: number }>();
      const finish = (): void => {
        settled = true;
        for (const [, r] of running) {
          this.host.clearTimeout(r.hedge);
          this.leave(r.f);
        }
        running.clear();
      };
      const start = (): boolean => {
        const now = this.host.now();
        while (next < sources.length) {
          const s = sources[next++]!;
          const f = this.flights.get(s.url);
          if (f) f.users++;
          else if (!usable(this.h, s, now)) continue;
          run(s, f ?? this.fetchOne(s));
          return true;
        }
        return false;
      };
      const run = (s: PhotoSource, f: Flight): void => {
        const hedge = this.host.setTimeout(() => {
          if (!settled && running.size < 2) start();
        }, HEDGE);
        running.set(s, { f, hedge });
        void f.done.then((out) => {
          const r = running.get(s);
          if (settled || !r) return;
          this.host.clearTimeout(r.hedge);
          running.delete(s);
          if (out.ok) {
            finish();
            resolve({ key: s.key, url: out.url });
            return;
          }
          if (running.size < 2) start();
          if (!running.size) {
            settled = true;
            reject(new PhotoMissing(nextTry(this.h, sources, this.host.now())));
          }
        });
      };
      if (!start()) reject(new PhotoMissing(nextTry(this.h, sources, this.host.now())));
    });
  }

  private leave(f: Flight): void {
    if (--f.users > 0) return;
    for (const [url, g] of this.flights) if (g === f) this.flights.delete(url);
    f.ctrl.abort();
  }

  private fetchOne(s: PhotoSource): Flight {
    const ctrl = new AbortController();
    let late = false;
    const timer = this.host.setTimeout(() => {
      late = true;
      ctrl.abort();
    }, TIMEOUT);
    const over = (): void => {
      this.host.clearTimeout(timer);
      if (this.flights.get(s.url) === f) this.flights.delete(s.url);
    };
    const done = this.request(s, ctrl.signal).then(
      (blob): Outcome => {
        over();
        if (blob === 'missing') {
          const was = this.h;
          this.h = onMissing(was, s, this.host.now());
          if (s.kind === 'app') {
            const stale = this.h.src.app !== was.src.app;
            this.report((a) => {
              a.appMissing(s);
              if (stale) a.appStale();
            });
          }
          return { ok: false };
        }
        this.h = onSuccess(this.h, s);
        if (this.alarmed) this.report((a) => a.sourceUp(s.kind));
        const had = this.mem.has(s.key);
        const url = this.keep(s.key, blob);
        if (!had) void this.box.put(s.key, blob);
        return { ok: true, url };
      },
      (e: unknown): Outcome => {
        over();
        if (late || !ctrl.signal.aborted) {
          const now = this.host.now();
          this.h = onFailure(this.h, s, now);
          const why = late ? 'timeout' : reason(e),
            wait = this.h.src[s.kind].openUntil - now;
          this.report((a) => a.sourceDown(s.kind, why, wait));
        }
        return { ok: false };
      },
    );
    const f: Flight = { done, ctrl, users: 1 };
    this.flights.set(s.url, f);
    return f;
  }

  private async request(s: PhotoSource, signal: AbortSignal): Promise<Blob | 'missing'> {
    const res = await this.host.fetch(s.url, { signal });
    if (res.status === 404) return 'missing';
    if (!res.ok) throw new Error('photo: HTTP ' + res.status);
    const type = res.headers.get('content-type') ?? '';
    if (!type.toLowerCase().startsWith('image/')) {
      void res.body?.cancel().catch(() => undefined);
      return 'missing';
    }
    const blob = await res.blob();
    if (!blob.size) return 'missing';
    return blob.type ? blob : new Blob([blob], { type });
  }
}

function reason(e: unknown): string {
  const m = /^photo: (HTTP \d+)$/.exec(e instanceof Error ? e.message : '');
  return m?.[1] ?? 'network error';
}
