import { alarm } from './photo-alarm';
export interface BoxHost {
  caches: CacheStorage | null;
  origin: string;
  persist?: (() => Promise<boolean>) | null;
}

export const BOX_PREFIX = 'mj-photos-';
const PATH = '/photo-box/';

export class PhotoBox {
  readonly name: string;
  private opening: Promise<Cache | null> | null = null;

  constructor(
    private readonly host: BoxHost,
    set: string,
  ) {
    this.name = BOX_PREFIX + set;
  }

  open(): Promise<void> {
    return this.cache().then(() => undefined);
  }

  async get(key: string): Promise<Blob | null> {
    const c = await this.cache();
    if (!c) return null;
    try {
      const res = await c.match(this.url(key));
      if (!res) return null;
      const blob = await res.blob();
      return blob.size > 0 && blob.type.startsWith('image/') ? blob : null;
    } catch {
      return null;
    }
  }

  async put(key: string, blob: Blob): Promise<void> {
    const c = await this.cache();
    if (!c) return;
    try {
      await c.put(this.url(key), new Response(blob, { headers: { 'content-type': blob.type } }));
    } catch {
    }
  }

  async drop(key: string): Promise<void> {
    const c = await this.cache();
    if (!c) return;
    try {
      await c.delete(this.url(key));
    } catch {
    }
  }

  private url(key: string): string {
    return this.host.origin.replace(/\/+$/, '') + PATH + key;
  }

  private cache(): Promise<Cache | null> {
    this.opening ??= this.start();
    return this.opening;
  }

  private async start(): Promise<Cache | null> {
    const caches = this.host.caches;
    if (!caches) {
      alarm((a) => a.boxOff());
      return null;
    }
    let cache: Cache;
    try {
      cache = await caches.open(this.name);
    } catch {
      alarm((a) => a.boxOff());
      return null;
    }
    try {
      for (const k of await caches.keys())
        if (k.startsWith(BOX_PREFIX) && k !== this.name) await caches.delete(k);
    } catch {
    }
    this.persist();
    return cache;
  }

  private persist(): void {
    const ask = this.host.persist;
    if (ask)
      Promise.resolve()
        .then(ask)
        .catch(() => undefined);
  }
}
