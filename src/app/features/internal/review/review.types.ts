
export interface ReviewList<T> {
  total: number;
  approved: number;
  notApproved: number;
  list: T[];
}

export interface CandidateReviewPhoto {
  small: string | null;
  medium: string | null;
  large: string | null;
}

export interface CandidateReview {
  candidateId: number;
  candidateGuid: string | null;
  citizenId: string;
  electionId: number;
  electionNameAr: string | null;
  electionNameEn: string | null;
  regionId: number | null;
  regionNameAr: string | null;
  regionNameEn: string | null;
  regionSortingOrder: number | null;
  wilayatId: number;
  wilayatNameAr: string | null;
  wilayatNameEn: string | null;
  wilayatSortingOrder: number | null;
  sortingOrder: number;
  fullNameAr: string;
  fullNameEn: string | null;
  dateOfBirth: string;
  age: number;
  ageGroupId: number;
  ageGroupDescription: string | null;
  ageGroupFrom: number | null;
  ageGroupTo: number | null;
  genderId: number;
  gender: string;
  qualificationId: number;
  qualificationNameAr: string | null;
  qualificationNameEn: string | null;
  mobile: string;
  isCouncilMember: boolean | null;
  imageSmallFileName: string | null;
  imageMediumFileName: string | null;
  imageLargeFileName: string | null;
  photo: CandidateReviewPhoto | null;
  isActive: boolean;
}

export interface VillageReview {
  villageId: number;
  nameAr: string;
  nameEn: string;
  regionId: number | null;
  regionNameAr: string | null;
  regionNameEn: string | null;
  wilayatId: number;
  wilayatNameAr: string | null;
  wilayatNameEn: string | null;
  sortingOrder: number;
  wilayatSortingOrder: number;
  regionSortingOrder: number;
  isActive: boolean;
}

export interface ReviewListRequest {
  regionId?: number;
  wilayatId?: number;
  isActive?: boolean;
}

export interface ReviewApproveRequest {
  ids: number[];
  isActive: boolean;
}

export interface ReviewApproveResult {
  requested: number;
  changed: number;
  isActive: boolean;
}

export type Kind = 'candidates' | 'villages';
export type Tri = 'all' | 'yes' | 'no';

export interface VillageFilter {
  gov: number | null;
  wil: number | null;
  state: Tri;
  q: string;
}
export interface CandidateFilter extends VillageFilter {
  sex: number | null;
  qual: number | null;
  age: number | null;
  council: Tri | 'unset';
  photo: 'all' | 'guid' | 'noguid';
}

export type CandidateSortKey =
  'nameAr' | 'nameEn' | 'wilayat' | 'order' | 'age' | 'dob' | 'cid' | 'id' | 'state';
export type VillageSortKey = 'nameAr' | 'nameEn' | 'wilayat' | 'order' | 'id' | 'state';

export interface Sort<K extends string> {
  key: K | null;
  desc: boolean;
}

export interface Counts {
  total: number;
  approved: number;
  notApproved: number;
}

export interface Option {
  id: number;
  ar: string | null;
  en: string | null;
}
