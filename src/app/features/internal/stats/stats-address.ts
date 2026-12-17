import { REGIONS, WILAYAT } from '../../../domain/places/places';
import { DS_OMAN, DsAt, DsTab } from './ds.types';

export type StTab = DsTab | 'hours';
export const ST_TABS: readonly StTab[] = ['dis', 'year', 'hours'];

export interface StAddress {
  tab: StTab;
  gov: number | null;
  wil: number | null;
  lit: number | null;
}

const whole = (v: string | null): number | null =>
  v !== null && /^\d{1,4}$/.test(v) ? Number(v) : null;

export function readAddress(search: string): StAddress {
  const p = new URLSearchParams(search),
    wilId = whole(p.get('wil')),
    wil = WILAYAT.find((w) => w.id === wilId) ?? null,
    govId = whole(p.get('gov')),
    gov = wil ? wil.region : REGIONS.some((r) => r.id === govId) ? govId : null;
  return {
    tab: ST_TABS.find((t) => t === p.get('tab')) ?? 'dis',
    gov,
    wil: wil ? wil.id : null,
    lit: whole(p.get('lit')),
  };
}

export function writeAddress(a: StAddress, search: string): string {
  const p = new URLSearchParams(search);
  const set = (k: string, v: string | null) => (v === null ? p.delete(k) : p.set(k, v));
  set('tab', a.tab === 'dis' ? null : a.tab);
  set('gov', a.gov === null ? null : String(a.gov));
  set('wil', a.wil === null ? null : String(a.wil));
  set('lit', a.lit === null ? null : String(a.lit));
  const s = p.toString();
  return s ? '?' + s : '';
}

export function atOf(gov: number | null, wil: number | null): DsAt {
  if (wil !== null) return { scope: 'wilayat', id: wil };
  return gov === null ? DS_OMAN : { scope: 'region', id: gov };
}

export function childrenOf(gov: number | null): DsAt[] {
  if (gov === null) return REGIONS.map((r) => ({ scope: 'region', id: r.id }));
  return WILAYAT.filter((w) => w.region === gov).map((w) => ({ scope: 'wilayat', id: w.id }));
}
