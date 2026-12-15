import type { CandidateReview, VillageReview } from './review.types';

export type FieldValue = string | number | boolean | null;
export interface Field {
  key: string;
  value: FieldValue;
  raw: boolean;
  flag: boolean;
}

const RAW = new Set([
  'candidateGuid',
  'citizenId',
  'dateOfBirth',
  'mobile',
  'gender',
  'imageSmallFileName',
  'imageMediumFileName',
  'imageLargeFileName',
  'photoSmall',
  'photoMedium',
  'photoLarge',
]);

const CANDIDATE_KEYS = [
  'candidateId',
  'candidateGuid',
  'citizenId',
  'electionId',
  'electionNameAr',
  'electionNameEn',
  'regionId',
  'regionNameAr',
  'regionNameEn',
  'regionSortingOrder',
  'wilayatId',
  'wilayatNameAr',
  'wilayatNameEn',
  'wilayatSortingOrder',
  'sortingOrder',
  'fullNameAr',
  'fullNameEn',
  'dateOfBirth',
  'age',
  'ageGroupId',
  'ageGroupDescription',
  'ageGroupFrom',
  'ageGroupTo',
  'genderId',
  'gender',
  'qualificationId',
  'qualificationNameAr',
  'qualificationNameEn',
  'mobile',
  'isCouncilMember',
  'imageSmallFileName',
  'imageMediumFileName',
  'imageLargeFileName',
] as const satisfies readonly (keyof CandidateReview)[];

const VILLAGE_KEYS = [
  'villageId',
  'nameAr',
  'nameEn',
  'regionId',
  'regionNameAr',
  'regionNameEn',
  'wilayatId',
  'wilayatNameAr',
  'wilayatNameEn',
  'sortingOrder',
  'wilayatSortingOrder',
  'regionSortingOrder',
  'isActive',
] as const satisfies readonly (keyof VillageReview)[];

const field = (key: string, value: FieldValue, flagged: readonly string[]): Field => ({
  key,
  value,
  raw: RAW.has(key),
  flag: flagged.includes(key),
});

export function candidateFields(r: CandidateReview, gaps: readonly string[]): Field[] {
  return [
    ...CANDIDATE_KEYS.map((k) => field(k, r[k], gaps)),
    field('photoSmall', r.photo?.small ?? null, gaps),
    field('photoMedium', r.photo?.medium ?? null, gaps),
    field('photoLarge', r.photo?.large ?? null, gaps),
    field('isActive', r.isActive, gaps),
  ];
}

export function villageFields(r: VillageReview, gaps: readonly string[]): Field[] {
  return VILLAGE_KEYS.map((k) => field(k, r[k], gaps));
}
