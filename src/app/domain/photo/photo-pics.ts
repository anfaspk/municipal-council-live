import { pathParts, PhotoPaths } from './photo-path';

const FIELDS = ['imu', 'ims', 'imm', 'iml'] as const;

export function cleanPics(c: unknown): PhotoPaths | null {
  if (!c || typeof c !== 'object') return null;
  const out: Record<string, string> = {};
  for (const k of FIELDS) {
    const v = (c as Record<string, unknown>)[k];
    if (pathParts(v)) out[k] = (v as string).trim();
  }
  return Object.keys(out).length ? Object.freeze(out) : null;
}

export function samePics(
  a: PhotoPaths | null | undefined,
  b: PhotoPaths | null | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return !a && !b;
  return FIELDS.every((k) => a[k] === b[k]);
}
