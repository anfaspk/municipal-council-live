import { cleanBase, PhotoBases } from './photo-bases';
import { PathParts, pathParts, PhotoPaths, PhotoSize } from './photo-path';
import { APP_PHOTO_DIR, CDN_TYPE } from './photo-set';

export type { PhotoPaths } from './photo-path';
export type PhotoRole = 'list' | 'card';
export type SourceKind = 'app' | 'cib' | 'cdn';
export interface PhotoSource {
  kind: SourceKind;
  size: PhotoSize;
  key: string;
  url: string;
}
export interface LadderCtx {
  sharp: boolean;
  bases: PhotoBases;
  origin: string;
  appLg: boolean;
}

const FIELD: Readonly<Record<PhotoSize, 'ims' | 'imm' | 'iml'>> = {
  sm: 'ims',
  md: 'imm',
  lg: 'iml',
};
const GUID_FIELDS = ['imm', 'ims', 'iml', 'imu'] as const;
const NONE: readonly PhotoSource[] = Object.freeze([]);
const LIST: readonly PhotoSize[] = Object.freeze(['sm', 'md'] as const);
const SHARP_LIST: readonly PhotoSize[] = Object.freeze(['md', 'sm'] as const);
const CARD: readonly PhotoSize[] = Object.freeze(['md', 'sm'] as const);
export const LARGE: readonly PhotoSize[] = Object.freeze(['lg'] as const);

export function photoGuid(pics: PhotoPaths | null | undefined): string | null {
  if (!pics) return null;
  for (const k of GUID_FIELDS) {
    const p = pathParts(pics[k]);
    if (p) return p.guid;
  }
  return null;
}

export function sizesFor(role: PhotoRole, sharp: boolean): readonly PhotoSize[] {
  return role === 'card' ? CARD : sharp ? SHARP_LIST : LIST;
}

const source = (kind: SourceKind, size: PhotoSize, guid: string, url: string): PhotoSource =>
  Object.freeze({ kind, size, key: size + '/' + guid, url });
const built = (kind: 'cib' | 'cdn', base: string, size: PhotoSize, guid: string): PhotoSource =>
  kind === 'cib'
    ? source('cib', size, guid, `${base}/${size}/${guid}.png`)
    : source('cdn', size, guid, `${base}/${guid}/${CDN_TYPE[size]}/photo-${size}.png`);

export function ladder(
  pics: PhotoPaths | null | undefined,
  sizes: readonly PhotoSize[],
  ctx: LadderCtx,
): readonly PhotoSource[] {
  const guid = photoGuid(pics);
  if (!guid) return NONE;
  const cib = cleanBase(ctx.bases.cib),
    ccb = cleanBase(ctx.bases.ccb),
    origin = cleanBase(ctx.origin);
  const out: PhotoSource[] = [],
    seen = new Set<string>();
  const add = (s: PhotoSource | null): void => {
    if (s && !seen.has(s.url)) {
      seen.add(s.url);
      out.push(s);
    }
  };
  const server = (kind: 'cib' | 'cdn', size: PhotoSize, g: string): PhotoSource | null => {
    const base = kind === 'cib' ? cib : ccb;
    return base ? built(kind, base, size, g) : null;
  };
  for (const size of sizes) {
    if (origin && (size !== 'lg' || ctx.appLg))
      add(source('app', size, guid, `${origin}/${APP_PHOTO_DIR}/${size}/${guid}.png`));
    const raw = pics?.[FIELD[size]],
      own: PathParts | null = pathParts(raw);
    if (own && raw) {
      const kind = own.form === 'asset' ? 'cib' : 'cdn',
        base = kind === 'cib' ? cib : ccb;
      if (base) add(source(kind, own.size, own.guid, base + '/' + raw.trim()));
      add(server(kind === 'cib' ? 'cdn' : 'cib', own.size, own.guid));
    } else {
      add(server('cib', size, guid));
      add(server('cdn', size, guid));
    }
  }
  return Object.freeze(out);
}

export function sameSources(a: readonly PhotoSource[], b: readonly PhotoSource[]): boolean {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((s, i) => {
        const t = b[i]!;
        return s.url === t.url && s.kind === t.kind && s.key === t.key;
      }))
  );
}
