import places from '../../../assets/places.json';
import { name } from '../format';
import { lang } from '../locale';

export interface Region {
  id: number;
  ar: string;
  en?: string | undefined;
  order: number;
}
export interface Wilayat {
  id: number;
  ar: string;
  en?: string | undefined;
  region: number;
  order: number;
  regionOrder: number;
}

const byOrder = (a: { order: number; id: number }, b: { order: number; id: number }) =>
  a.order - b.order || a.id - b.id;

export const REGIONS: readonly Region[] = [...places.regions].sort(byOrder);
export const WILAYAT: readonly Wilayat[] = [...places.wilayat].sort(
  (a, b) => a.regionOrder - b.regionOrder || byOrder(a, b),
);

const REGION_BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
const WIL_BY_ID = new Map(WILAYAT.map((w) => [w.id, w]));

export const govEn = (id: number): string | undefined => {
  const en = REGION_BY_ID.get(id)?.en;
  return en && bareGov(en);
};
export const wilEn = (id: number): string | undefined => WIL_BY_ID.get(id)?.en;
export const regionOrder = (id: number): number => REGION_BY_ID.get(id)?.order ?? 1000 + id;
export const wilOrder = (id: number): number => WIL_BY_ID.get(id)?.order ?? 1000 + id;
const WILS_BY_REGION = new Map<number, Wilayat[]>();
for (const w of WILAYAT) WILS_BY_REGION.set(w.region, [...(WILS_BY_REGION.get(w.region) ?? []), w]);

export const regionWils = (id: number): readonly Wilayat[] => WILS_BY_REGION.get(id) ?? [];

export const shownGov = (id: number, ar: string): string => (lang() === 'en' && govEn(id)) || ar;
export const shownWil = (id: number, ar: string): string => (lang() === 'en' && wilEn(id)) || ar;

export const bareGov = (n: string): string =>
  n.replace(/^محافظة\s+/, '').replace(/\s+Governorate$/i, '');
export const wilayatName = (id: number): string => name(WIL_BY_ID.get(id));
export const regionName = (id: number): string => bareGov(name(REGION_BY_ID.get(id)));
