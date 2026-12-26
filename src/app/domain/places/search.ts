import { name } from '../format';
import { normalizeAr } from '../validate/search';
import { regionName, REGIONS, WILAYAT } from './places';

export interface FoundPlace {
  kind: 'gov' | 'wil';
  id: number;
  name: string;
  gov: string;
}

const plain = (s: string): string =>
  normalizeAr(s).replace(/['’`]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

const stem = (n: string): string => n.replace(/^محافظه /, '').replace(/^(ال|al |a[drs]h? )/, '');

export function placeSearch(q: string, max = 8): FoundPlace[] {
  const asked = plain(q),
    words = asked.split(' ').filter(Boolean);
  if (!words.length) return [];
  const pick = <T extends { ar: string; en?: string | undefined }>(all: readonly T[]): T[] => {
    const hits = all.flatMap((p) => {
      const names = [plain(p.ar), plain(p.en ?? '')].filter((n) =>
        words.every((w) => n.includes(w)),
      );
      if (!names.length) return [];
      const first = names.some((n) => n.startsWith(asked) || stem(n).startsWith(stem(asked)));
      return [{ p, first }];
    });
    return [...hits.filter((h) => h.first), ...hits.filter((h) => !h.first)].map((h) => h.p);
  };
  return [
    ...pick(REGIONS).map((r): FoundPlace => ({
      kind: 'gov',
      id: r.id,
      name: regionName(r.id),
      gov: '',
    })),
    ...pick(WILAYAT).map((w): FoundPlace => ({
      kind: 'wil',
      id: w.id,
      name: name(w),
      gov: regionName(w.region),
    })),
  ].slice(0, max);
}
