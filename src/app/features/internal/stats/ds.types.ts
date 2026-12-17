
export type DsTab = 'dis' | 'year';
export const DS_TABS: readonly DsTab[] = ['dis', 'year'];
export type DsAge = '21plus' | 'under21' | 'all';
export type DsSex = 'all' | 'm' | 'f';

export type DsScope = 'overall' | 'region' | 'wilayat';
export interface DsAt {
  scope: DsScope;
  id: number;
}
export const DS_OMAN: DsAt = { scope: 'overall', id: 0 };

export interface DsAsk {
  tab: DsTab;
  at: DsAt;
  age: DsAge;
}
export const askKey = (a: DsAsk): string =>
  a.tab + ':' + a.at.scope + ':' + a.at.id + (a.tab === 'dis' ? ':' + a.age : '');

export interface DsRequest {
  scope: DsScope;
  regionId?: number;
  wilayatId?: number;
  gender: 'all';
  age?: DsAge;
  hPSL: boolean;
}
export function requestOf(a: DsAsk, hours = true): DsRequest {
  const place =
    a.at.scope === 'region'
      ? { scope: a.at.scope, regionId: a.at.id }
      : a.at.scope === 'wilayat'
        ? { scope: a.at.scope, wilayatId: a.at.id }
        : { scope: a.at.scope };
  return { ...place, gender: 'all', ...(a.tab === 'dis' ? { age: a.age } : {}), hPSL: hours };
}

export interface DsCountResp {
  i?: unknown;
  y?: unknown;
  n?: unknown;
  nE?: unknown;
  [figure: string]: unknown;
}
export interface DsHourResp extends DsCountResp {
  pH?: unknown;
  dTL?: unknown;
  yL?: unknown;
}
export interface DsResp {
  sc?: unknown;
  g?: unknown;
  aG?: unknown;
  lV?: unknown;
  t?: DsCountResp;
  dTL?: unknown;
  yL?: unknown;
  hPSL?: unknown;
}

export interface DsTrio {
  t: number | null;
  m: number | null;
  f: number | null;
}
export interface DsCount {
  c: DsTrio | null;
  r: DsTrio;
  v: DsTrio;
  nV: DsTrio;
}
export interface DsItem {
  id: number;
  ar: string;
  en: string;
  n: DsCount;
}
export interface DsHour {
  h: number;
  v: DsTrio;
  items: readonly DsTrio[];
}
export interface DsStats {
  tab: DsTab;
  lastVote: string;
  total: DsCount;
  items: readonly DsItem[];
  hours: readonly DsHour[];
}
