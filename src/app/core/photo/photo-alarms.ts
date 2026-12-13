import { APP_PHOTO_DIR } from '../../domain/photo/photo-set';
import { PhotoSource, SourceKind } from '../../domain/photo/photo-ladder';
import { log } from '../log/log';

const NAME: Readonly<Record<SourceKind, string>> = { app: 'app', cib: 'photo server', cdn: 'CDN' };
const secs = (ms: number): number => Math.max(1, Math.ceil(ms / 1000));

export const PHOTO_ALARM = {
  appMissing: 'photo:app-missing',
  appStale: 'photo:app-stale',
  down: (k: SourceKind): string => 'photo:down:' + k,
  allDown: 'photo:all-down',
  boxOff: 'photo:box-off',
} as const;

export function appMissing(s: PhotoSource): void {
  log.once(
    PHOTO_ALARM.appMissing,
    `candidate photo: the app's own copy is missing (${s.key}); is ${APP_PHOTO_DIR} deployed and current?`,
  );
}

export function appStale(): void {
  log.once(
    PHOTO_ALARM.appStale,
    "candidate photo: the app's photo set looks stale or missing; using the photo server and the CDN for 5 min",
  );
}

export function sourceDown(kind: SourceKind, reason: string, retryIn: number): void {
  log.once(
    PHOTO_ALARM.down(kind),
    `candidate photo: ${NAME[kind]} failed (${reason}); retrying in ${secs(retryIn)} s`,
  );
}

export function allDown(key: string, retryIn: number): void {
  log.once(
    PHOTO_ALARM.allDown,
    `candidate photo: every source failed for ${key}; retrying in ${secs(retryIn)} s`,
  );
}

export function boxOff(): void {
  log.once(
    PHOTO_ALARM.boxOff,
    'candidate photo: no photo box on this browser (private window?); photos load from the network',
  );
}

export function sourceUp(kind: SourceKind): void {
  log.clear(PHOTO_ALARM.down(kind));
  log.clear(PHOTO_ALARM.allDown);
  if (kind === 'app') log.clear(PHOTO_ALARM.appStale);
}
