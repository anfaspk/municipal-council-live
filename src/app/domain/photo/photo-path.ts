
export type PhotoSize = 'sm' | 'md' | 'lg';
export type PhotoForm = 'asset' | 'cdn';
export interface PathParts {
  form: PhotoForm;
  guid: string;
  size: PhotoSize;
}
export type PhotoPaths = Readonly<{ imu?: string; ims?: string; imm?: string; iml?: string }>;

const GUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ASSET = new RegExp(`^(sm|md|lg)/(${GUID})\\.png$`, 'i');
const CDN = new RegExp(`^(${GUID})/(?:1|10|11)/photo-(sm|md|lg)\\.png$`, 'i');

export function pathParts(path: unknown): PathParts | null {
  const p = typeof path === 'string' ? path.trim() : '';
  const a = ASSET.exec(p);
  if (a)
    return { form: 'asset', guid: a[2]!.toLowerCase(), size: a[1]!.toLowerCase() as PhotoSize };
  const c = CDN.exec(p);
  if (c) return { form: 'cdn', guid: c[1]!.toLowerCase(), size: c[2]!.toLowerCase() as PhotoSize };
  return null;
}
