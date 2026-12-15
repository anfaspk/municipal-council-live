import { unshape } from '../../../domain/format';
import type {
  CandidateFilter,
  CandidateReview,
  CandidateSortKey,
  Counts,
  Option,
  Sort,
  Tri,
  VillageFilter,
  VillageReview,
  VillageSortKey,
} from './review.types';

export type Row = CandidateReview | VillageReview;
export const idOf = (r: Row): number => ('candidateId' in r ? r.candidateId : r.villageId);

export const NO_VILLAGE_FILTER: VillageFilter = { gov: null, wil: null, state: 'all', q: '' };
export const NO_CANDIDATE_FILTER: CandidateFilter = {
  ...NO_VILLAGE_FILTER,
  sex: null,
  qual: null,
  age: null,
  council: 'all',
  photo: 'all',
};

export const needle = (q: string): string => unshape(q.trim()).toLowerCase();
const hits = (n: string, values: readonly (string | number | null)[]): boolean =>
  n === '' || values.some((v) => v !== null && String(v).toLowerCase().includes(n));
const tri = (f: Tri, v: boolean): boolean => f === 'all' || (f === 'yes') === v;
const govOk = (f: number | null, v: number | null): boolean => f === null || (v ?? 0) === f;

export function filterVillages(rows: readonly VillageReview[], f: VillageFilter): VillageReview[] {
  const n = needle(f.q);
  return rows.filter(
    (r) =>
      govOk(f.gov, r.regionId) &&
      (f.wil === null || r.wilayatId === f.wil) &&
      tri(f.state, r.isActive) &&
      hits(n, [r.nameAr, r.nameEn, r.villageId]),
  );
}

export function filterCandidates(
  rows: readonly CandidateReview[],
  f: CandidateFilter,
): CandidateReview[] {
  const n = needle(f.q);
  return rows.filter(
    (r) =>
      govOk(f.gov, r.regionId) &&
      (f.wil === null || r.wilayatId === f.wil) &&
      tri(f.state, r.isActive) &&
      (f.sex === null || r.genderId === f.sex) &&
      (f.qual === null || r.qualificationId === f.qual) &&
      (f.age === null || r.ageGroupId === f.age) &&
      (f.council === 'all' ||
        (f.council === 'unset'
          ? r.isCouncilMember === null
          : r.isCouncilMember === (f.council === 'yes'))) &&
      (f.photo === 'all' || (r.candidateGuid !== null) === (f.photo === 'guid')) &&
      hits(n, [r.fullNameAr, r.fullNameEn, r.citizenId, r.mobile, r.candidateId, r.candidateGuid]),
  );
}

export function countsOf(rows: readonly Row[]): Counts {
  let approved = 0;
  for (const r of rows) if (r.isActive) approved++;
  return { total: rows.length, approved, notApproved: rows.length - approved };
}


const AR = new Intl.Collator('ar');
const textOf = new Map<string, Intl.Collator>();
const collator = (lang: string): Intl.Collator => {
  let c = textOf.get(lang);
  if (!c) textOf.set(lang, (c = new Intl.Collator(lang)));
  return c;
};
type Val = string | number | boolean | null;
function cmp(a: Val, b: Val, desc: boolean, text: Intl.Collator | null): number {
  const ea = a === null || a === '',
    eb = b === null || b === '';
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  let c: number;
  if (typeof a === 'string' && typeof b === 'string')
    c = text ? text.compare(a, b) : a < b ? -1 : a > b ? 1 : 0;
  else c = Number(a) - Number(b);
  return desc ? -c : c;
}

export const pick = (ar: string | null, en: string | null, lang: string): string | null =>
  lang === 'en' && en ? en : ar;

function sortBy<T extends Row>(
  rows: readonly T[],
  value: (r: T) => Val,
  desc: boolean,
  text: Intl.Collator | null,
): T[] {
  return rows
    .map((r, i) => ({ r, i, v: value(r) }))
    .sort((a, b) => cmp(a.v, b.v, desc, text) || a.i - b.i)
    .map((x) => x.r);
}

export function sortCandidates(
  rows: readonly CandidateReview[],
  s: Sort<CandidateSortKey>,
  lang: string,
): CandidateReview[] {
  if (s.key === null) return [...rows];
  const ar =
    s.key === 'nameAr' ? AR : s.key === 'wilayat' || s.key === 'nameEn' ? collator(lang) : null;
  const value: Record<CandidateSortKey, (r: CandidateReview) => Val> = {
    nameAr: (r) => r.fullNameAr,
    nameEn: (r) => r.fullNameEn,
    wilayat: (r) => pick(r.wilayatNameAr, r.wilayatNameEn, lang),
    order: (r) => r.sortingOrder,
    age: (r) => r.age,
    dob: (r) => r.dateOfBirth,
    cid: (r) => r.citizenId,
    id: (r) => r.candidateId,
    state: (r) => r.isActive,
  };
  return sortBy(rows, value[s.key], s.desc, ar);
}

export function sortVillages(
  rows: readonly VillageReview[],
  s: Sort<VillageSortKey>,
  lang: string,
): VillageReview[] {
  if (s.key === null) return [...rows];
  const text = s.key === 'nameAr' ? AR : collator(lang);
  const value: Record<VillageSortKey, (r: VillageReview) => Val> = {
    nameAr: (r) => r.nameAr,
    nameEn: (r) => r.nameEn,
    wilayat: (r) => pick(r.wilayatNameAr, r.wilayatNameEn, lang),
    order: (r) => r.sortingOrder,
    id: (r) => r.villageId,
    state: (r) => r.isActive,
  };
  return sortBy(rows, value[s.key], s.desc, text);
}


function optionsBy<T>(
  rows: readonly T[],
  of: (r: T) => { id: number; ar: string | null; en: string | null; order: number | null },
): Option[] {
  const seen = new Map<number, { o: Option; order: number | null }>();
  for (const r of rows) {
    const v = of(r);
    if (!seen.has(v.id)) seen.set(v.id, { o: { id: v.id, ar: v.ar, en: v.en }, order: v.order });
  }
  const n = (x: number | null) => x ?? Number.MIN_SAFE_INTEGER;
  return [...seen.values()]
    .sort((a, b) => n(a.order) - n(b.order) || a.o.id - b.o.id)
    .map((x) => x.o);
}

export const govOptions = (rows: readonly Row[]): Option[] =>
  optionsBy(rows, (r) => ({
    id: r.regionId ?? 0,
    ar: r.regionNameAr,
    en: r.regionNameEn,
    order: r.regionId === null ? null : r.regionSortingOrder,
  }));

export const wilOptions = (rows: readonly Row[], gov: number | null): Option[] =>
  optionsBy(
    rows.filter((r) => govOk(gov, r.regionId)),
    (r) => ({
      id: r.wilayatId,
      ar: r.wilayatNameAr,
      en: r.wilayatNameEn,
      order: r.wilayatSortingOrder,
    }),
  );

export const sexOptions = (rows: readonly CandidateReview[]): Option[] =>
  optionsBy(rows, (r) => ({ id: r.genderId, ar: r.gender, en: r.gender, order: r.genderId }));
export const qualOptions = (rows: readonly CandidateReview[]): Option[] =>
  optionsBy(rows, (r) => ({
    id: r.qualificationId,
    ar: r.qualificationNameAr,
    en: r.qualificationNameEn,
    order: r.qualificationId,
  }));
export const ageOptions = (rows: readonly CandidateReview[]): Option[] =>
  optionsBy(rows, (r) => ({
    id: r.ageGroupId,
    ar: r.ageGroupDescription,
    en: r.ageGroupDescription,
    order: r.ageGroupFrom ?? r.ageGroupId,
  }));


const CANDIDATE_LOOKUPS = [
  'electionNameAr',
  'electionNameEn',
  'regionId',
  'regionNameAr',
  'regionNameEn',
  'regionSortingOrder',
  'wilayatNameAr',
  'wilayatNameEn',
  'wilayatSortingOrder',
  'ageGroupDescription',
  'ageGroupFrom',
  'ageGroupTo',
  'qualificationNameAr',
  'qualificationNameEn',
] as const satisfies readonly (keyof CandidateReview)[];
const VILLAGE_LOOKUPS = [
  'regionId',
  'regionNameAr',
  'regionNameEn',
  'wilayatNameAr',
  'wilayatNameEn',
] as const satisfies readonly (keyof VillageReview)[];

export const candidateGaps = (r: CandidateReview): string[] =>
  CANDIDATE_LOOKUPS.filter((k) => r[k] === null);
export const villageLookupGaps = (r: VillageReview): string[] =>
  VILLAGE_LOOKUPS.filter((k) => r[k] === null);

export type PhotoState = 'noguid' | 'nourl' | 'urls';
export function photoState(r: CandidateReview): PhotoState {
  if (r.candidateGuid === null) return 'noguid';
  const p = r.photo;
  return p && (p.small || p.medium || p.large) ? 'urls' : 'nourl';
}

export function villageOrderGaps(rows: readonly VillageReview[]): Map<number, string[]> {
  const byWil = new Map<number, VillageReview[]>();
  for (const r of rows) {
    const l = byWil.get(r.wilayatId);
    if (l) l.push(r);
    else byWil.set(r.wilayatId, [r]);
  }
  const out = new Map<number, string[]>();
  for (const list of byWil.values()) {
    if (list.length < 2) continue;
    for (const key of ['wilayatSortingOrder', 'regionSortingOrder'] as const) {
      const usual = modeOf(list.map((r) => r[key]));
      for (const r of list)
        if (r[key] !== usual) out.set(r.villageId, [...(out.get(r.villageId) ?? []), key]);
    }
  }
  return out;
}
function modeOf(values: readonly number[]): number {
  const n = new Map<number, number>();
  for (const v of values) n.set(v, (n.get(v) ?? 0) + 1);
  let best = values[0] ?? 0,
    most = 0;
  for (const [v, c] of n) if (c > most || (c === most && v < best)) [best, most] = [v, c];
  return best;
}


export const MAX_IDS = 5000;
export function chunksOf(ids: Iterable<number>, size = MAX_IDS): number[][] {
  const all = [...new Set(ids)].sort((a, b) => a - b),
    out: number[][] = [];
  for (let i = 0; i < all.length; i += size) out.push(all.slice(i, i + size));
  return out;
}

export function pageOf<T>(
  rows: readonly T[],
  page: number,
  size: number,
): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    p = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages };
}
