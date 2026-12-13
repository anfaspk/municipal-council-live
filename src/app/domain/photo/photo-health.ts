import { PhotoSource, SourceKind } from './photo-ladder';

export interface SourceState {
  fails: number;
  openUntil: number;
}
export interface Health {
  readonly src: Readonly<Record<SourceKind, Readonly<SourceState>>>;
  readonly missing: ReadonlyMap<string, number>;
  readonly appMiss: number;
  readonly appSeen: boolean;
}

export const BACKOFF = [30_000, 60_000, 120_000, 300_000] as const;
export const MISSING_TTL = 300_000,
  STALE_TRIP = 3,
  MIN_RETRY = 10_000;

const CLOSED: Readonly<SourceState> = Object.freeze({ fails: 0, openUntil: 0 });
const ALL_CLOSED = Object.freeze({ app: CLOSED, cib: CLOSED, cdn: CLOSED });
const NO_MISSING: ReadonlyMap<string, number> = new Map();
export const FRESH: Health = Object.freeze({
  src: ALL_CLOSED,
  missing: NO_MISSING,
  appMiss: 0,
  appSeen: false,
});

const withSrc = (h: Health, kind: SourceKind, st: Readonly<SourceState>): Health['src'] =>
  h.src[kind] === st ? h.src : Object.freeze({ ...h.src, [kind]: st });

export function onSuccess(h: Health, s: PhotoSource): Health {
  const app = s.kind === 'app',
    src = withSrc(h, s.kind, CLOSED);
  let missing = h.missing;
  if (missing.has(s.url)) {
    const m = new Map(missing);
    m.delete(s.url);
    missing = m;
  }
  const appMiss = app ? 0 : h.appMiss,
    appSeen = h.appSeen || app;
  return src === h.src && missing === h.missing && appMiss === h.appMiss && appSeen === h.appSeen
    ? h
    : Object.freeze({ src, missing, appMiss, appSeen });
}

export function onMissing(h: Health, s: PhotoSource, now: number): Health {
  const missing = new Map<string, number>();
  for (const [u, until] of h.missing) if (until > now) missing.set(u, until);
  missing.set(s.url, now + MISSING_TTL);
  let src = h.src,
    appMiss = h.appMiss;
  if (s.kind === 'app') {
    appMiss += 1;
    if (appMiss >= STALE_TRIP && !h.appSeen) {
      src = withSrc(
        h,
        'app',
        Object.freeze({ fails: h.src.app.fails, openUntil: now + MISSING_TTL }),
      );
      appMiss = 0;
    }
  }
  return Object.freeze({ src, missing, appMiss, appSeen: h.appSeen });
}

export function onFailure(h: Health, s: PhotoSource, now: number): Health {
  const fails = h.src[s.kind].fails + 1,
    wait = BACKOFF[Math.min(fails, BACKOFF.length) - 1]!;
  return Object.freeze({
    ...h,
    src: withSrc(h, s.kind, Object.freeze({ fails, openUntil: now + wait })),
  });
}

export function onOnline(h: Health): Health {
  return h.src === ALL_CLOSED ? h : Object.freeze({ ...h, src: ALL_CLOSED });
}

export function usable(h: Health, s: PhotoSource, now: number): boolean {
  return h.src[s.kind].openUntil <= now && (h.missing.get(s.url) ?? 0) <= now;
}

export function nextTry(h: Health, sources: readonly PhotoSource[], now: number): number {
  let soonest = Infinity;
  for (const s of sources)
    soonest = Math.min(soonest, Math.max(h.src[s.kind].openUntil, h.missing.get(s.url) ?? 0) - now);
  return Number.isFinite(soonest) ? Math.max(MIN_RETRY, soonest) : MIN_RETRY;
}
