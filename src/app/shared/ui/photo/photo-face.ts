import type { Loaded } from '../../../core/photo/photo-loader';
import type { PhotoSource } from '../../../domain/photo/photo-ladder';

export type FaceState = 'wait' | 'late' | 'shown' | 'none';
export const SHIMMER = 10_000;

export function inMemory(
  photos: { ready(key: string): string | null },
  sources: readonly PhotoSource[],
): Loaded | null {
  for (const s of sources) {
    const url = photos.ready(s.key);
    if (url) return { key: s.key, url };
  }
  return null;
}
