import { photoUrl } from './photo-base';
import { BUNDLE_DIR, BUNDLE_GUIDS, BUNDLE_KEY } from './photo-bundle.data';
const GUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ASSET = new RegExp(`^(sm|md|lg)/(${GUID})\\.png$`, 'i');
const CDN = new RegExp(`^(${GUID})/(?:1|10|11)/photo-(sm|md|lg)\\.png$`, 'i');
let bundled: ReadonlySet<string> | null = null;
const bundle = (): ReadonlySet<string> => {
  if (!bundled) {
    const s = new Set<string>();
    for (let i = 0; i + BUNDLE_KEY <= BUNDLE_GUIDS.length; i += BUNDLE_KEY)
      s.add(BUNDLE_GUIDS.slice(i, i + BUNDLE_KEY));
    bundled = s;
  }
  return bundled;
};
export function pathParts(path: unknown): { guid: string; size: 'sm' | 'md' | 'lg' } | null {
  const p = typeof path === 'string' ? path.trim() : '';
  const a = ASSET.exec(p);
  if (a) return { guid: a[2]!.toLowerCase(), size: a[1]!.toLowerCase() as 'sm' | 'md' | 'lg' };
  const c = CDN.exec(p);
  if (c) return { guid: c[1]!.toLowerCase(), size: c[2]!.toLowerCase() as 'sm' | 'md' | 'lg' };
  return null;
}
export function bundledUrl(path: unknown): string | undefined {
  const p = pathParts(path);
  if (!p || p.size === 'lg' || !bundle().has(p.guid.replace(/-/g, '').slice(0, BUNDLE_KEY)))
    return undefined;
  return `${BUNDLE_DIR}/${p.size}/${p.guid}.png`;
}
export function photoSrc(path: unknown): string | undefined {
  return bundledUrl(path) ?? photoUrl(path);
}
