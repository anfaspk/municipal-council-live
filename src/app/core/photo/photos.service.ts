import { computed, DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { PhotoPaths, PhotoSize } from '../../domain/photo/photo-path';
import { ladder, LARGE, PhotoRole, PhotoSource, sizesFor } from '../../domain/photo/photo-ladder';
import { APP_PHOTO_SET } from '../../domain/photo/photo-set';
import { LARGE_PHOTOS } from '../../domain/photo-size';
import { ServerClock } from '../clock/server-clock.service';
import { ViewportState } from '../screen/viewport.state';
import { BoxHost, PhotoBox } from './photo-box';
import { Loaded, LoaderHost, PhotoLoader } from './photo-loader';

type IdleWindow = Window & { requestIdleCallback?: (fn: () => void) => number };

export function appOrigin(baseUri: string): string {
  try {
    return new URL('.', baseUri).href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

@Injectable({ providedIn: 'root' })
export class Photos {
  private readonly vs = inject(ViewportState);
  private readonly win = inject(DOCUMENT).defaultView as IdleWindow | null;
  readonly bases = inject(ServerClock).photoBases;
  readonly sharp = computed(
    () => this.vs.dpr() * (this.vs.form() === 'stage' ? this.vs.layout().scale : 1) >= 1.5,
  );
  readonly saveData = this.vs.saveData;
  readonly large = LARGE_PHOTOS;
  readonly origin = appOrigin(inject(DOCUMENT).baseURI);
  private readonly ver = signal(0);
  readonly version = this.ver.asReadonly();
  private readonly box: PhotoBox;
  readonly loader: PhotoLoader;

  constructor() {
    const w = this.win;
    this.box = new PhotoBox(boxHost(w), APP_PHOTO_SET);
    this.loader = new PhotoLoader(loaderHost(w), this.box, () => this.bump());
    if (!w) return;
    const online = (): void => {
      this.loader.online();
      this.bump();
    };
    w.addEventListener('online', online);
    inject(DestroyRef).onDestroy(() => w.removeEventListener('online', online));
    idle(w, () => void this.box.open());
  }

  sources(
    pics: PhotoPaths | null | undefined,
    sizes: readonly PhotoSize[],
  ): readonly PhotoSource[] {
    return ladder(pics, sizes, {
      sharp: this.sharp(),
      bases: this.bases(),
      origin: this.origin,
      appLg: this.large,
    });
  }

  load(sources: readonly PhotoSource[]): Promise<Loaded> {
    return this.loader.load(sources);
  }

  warm(lists: readonly (readonly PhotoSource[])[]): void {
    this.loader.warm(lists, { saveData: this.saveData() });
  }

  warmFaces(faces: Iterable<{ pics: PhotoPaths | null | undefined; role: PhotoRole }>): void {
    const sharp = this.sharp(),
      lists: (readonly PhotoSource[])[] = [],
      large: (readonly PhotoSource[])[] = [];
    for (const f of faces) {
      const s = this.sources(f.pics, sizesFor(f.role, sharp));
      if (s.length) lists.push(s);
      if (this.large && f.role === 'card') {
        const l = this.sources(f.pics, LARGE);
        if (l.length) large.push(l);
      }
    }
    lists.push(...large);
    if (lists.length) this.warm(lists);
  }

  ready(key: string): string | null {
    return this.loader.ready(key);
  }

  bad(key: string): void {
    this.loader.bad(key);
  }

  retain(url: string): void {
    this.loader.retain(url);
  }
  release(url: string): void {
    this.loader.release(url);
  }

  private bump(): void {
    this.ver.update((v) => v + 1);
  }
}

function idle(w: IdleWindow, fn: () => void): void {
  if (w.requestIdleCallback) w.requestIdleCallback(fn);
  else w.setTimeout(fn, 0);
}

function boxHost(w: Window | null): BoxHost {
  let caches: CacheStorage | null = null;
  try {
    caches = w?.caches ?? null;
  } catch {
  }
  const storage = w?.navigator.storage;
  return {
    caches,
    origin: w?.location.origin ?? '',
    persist: storage?.persist ? () => storage.persist() : null,
  };
}

function loaderHost(w: IdleWindow | null): LoaderHost {
  return {
    fetch: (url, init) =>
      w ? w.fetch(url, init) : Promise.reject(new Error('photo: no window to fetch with')),
    now: () => Date.now(),
    setTimeout: (fn, ms) => (w ? w.setTimeout(fn, ms) : 0),
    clearTimeout: (id) => w?.clearTimeout(id),
    idle: (fn) => (w ? idle(w, fn) : undefined),
    objectUrl: (b) => URL.createObjectURL(b),
    revoke: (url) => URL.revokeObjectURL(url),
  };
}
