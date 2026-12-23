export type VtScope = 'overall' | 'region' | 'wilayat' | 'village';

export interface VtRequest {
  scope: VtScope;
  regionId?: number;
  wilayatId?: number;
  villageId?: number;
  gender: 'all';
}

export interface VtTinyResp {
  i?: unknown;
  n?: unknown;
  nE?: unknown;
}
export interface VtCountResp {
  i?: unknown;
  n?: unknown;
  nE?: unknown;
  v?: unknown;
  vM?: unknown;
  vF?: unknown;
}
export interface VtHourResp extends VtCountResp {
  pH?: unknown;
  wTL?: unknown;
  eTL?: unknown;
}
export interface VtResp {
  sc?: unknown;
  g?: unknown;
  r?: VtTinyResp;
  w?: VtTinyResp;
  vL?: VtTinyResp;
  lV?: unknown;
  v?: VtCountResp;
  wTL?: unknown;
  eTL?: unknown;
  hPSL?: unknown;
}

export type VtList = 'work' | 'edu';
export const VT_LISTS: readonly VtList[] = ['work', 'edu'];

export interface VtCount {
  t: number | null;
  m: number | null;
  f: number | null;
}
export interface VtType {
  id: number;
  ar: string;
  en: string;
  c: VtCount;
}
export interface VtHour {
  h: number;
  c: VtCount;
  work: readonly VtCount[];
  edu: readonly VtCount[];
}
export interface VtPlace {
  id: number;
  ar: string;
  en?: string | undefined;
}
export interface Voters {
  scope: VtScope;
  gov: VtPlace | null;
  wil: VtPlace | null;
  vil: VtPlace | null;
  lastVote: string;
  total: VtCount;
  work: readonly VtType[];
  edu: readonly VtType[];
  hours: readonly VtHour[];
}

const OTHER_EN = /^(not applicable|n\/a|other|others)$/i;
const OTHER_AR = new Set(['غير ذلك', 'لا ينطبق', 'أخرى', 'اخرى']);
export function catchAllRank(t: VtType): number {
  if (t.id === 0) return 2;
  return OTHER_EN.test(t.en.trim()) || OTHER_AR.has(t.ar.trim()) ? 1 : 0;
}
export const isCatchAll = (t: VtType): boolean => catchAllRank(t) > 0;

export interface VtAt {
  scope: VtScope;
  id: number;
}
export const OMAN_AT: VtAt = { scope: 'overall', id: 0 };
export const atKey = (p: VtAt): string => p.scope + ':' + p.id;
export function requestOf(p: VtAt): VtRequest {
  if (p.scope === 'region') return { scope: 'region', regionId: p.id, gender: 'all' };
  if (p.scope === 'wilayat') return { scope: 'wilayat', wilayatId: p.id, gender: 'all' };
  if (p.scope === 'village') return { scope: 'village', villageId: p.id, gender: 'all' };
  return { scope: 'overall', gender: 'all' };
}
