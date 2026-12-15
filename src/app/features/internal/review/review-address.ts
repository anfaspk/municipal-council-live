import { NO_CANDIDATE_FILTER, NO_VILLAGE_FILTER } from './review.model';
import type {
  CandidateFilter,
  CandidateSortKey,
  Kind,
  Sort,
  Tri,
  VillageFilter,
  VillageSortKey,
} from './review.types';

export const PAGE_SIZES = [50, 100, 250] as const;
export const PAGE_SIZE = 100;

const CAND_KEYS: readonly CandidateSortKey[] = [
  'nameAr',
  'nameEn',
  'wilayat',
  'order',
  'age',
  'dob',
  'cid',
  'id',
  'state',
];
const VILL_KEYS: readonly VillageSortKey[] = [
  'nameAr',
  'nameEn',
  'wilayat',
  'order',
  'id',
  'state',
];

export interface View<F, K extends string> {
  filter: F;
  sort: Sort<K>;
  page: number;
  size: number;
}
export interface Address {
  tab: Kind;
  cand: View<CandidateFilter, CandidateSortKey>;
  vill: View<VillageFilter, VillageSortKey>;
}

const int = (v: string | null): number | null => {
  if (v === null || !/^\d+$/.test(v)) return null;
  return Number(v);
};
const one = <T extends string>(v: string | null, of: readonly T[], none: T): T =>
  (of as readonly string[]).includes(v ?? '') ? (v as T) : none;
const TRI: readonly Tri[] = ['all', 'yes', 'no'];

function viewOf<F, K extends string>(
  p: URLSearchParams,
  filter: F,
  keys: readonly K[],
): View<F, K> {
  const size = int(p.get('ps'));
  return {
    filter,
    sort: { key: one<K | ''>(p.get('sort'), keys, '') || null, desc: p.get('dir') === 'desc' },
    page: int(p.get('pg')) ?? 1,
    size: size !== null && (PAGE_SIZES as readonly number[]).includes(size) ? size : PAGE_SIZE,
  };
}
const blank = <F, K extends string>(filter: F): View<F, K> => ({
  filter,
  sort: { key: null, desc: false },
  page: 1,
  size: PAGE_SIZE,
});

export function readAddress(search: string): Address {
  const p = new URLSearchParams(search);
  const tab: Kind = p.get('tab') === 'villages' ? 'villages' : 'candidates';
  const base: VillageFilter = {
    gov: int(p.get('gov')),
    wil: int(p.get('wil')),
    state: one(p.get('st'), TRI, 'all'),
    q: p.get('q') ?? '',
  };
  if (tab === 'villages')
    return {
      tab,
      cand: blank(NO_CANDIDATE_FILTER),
      vill: viewOf(p, base, VILL_KEYS),
    };
  const cand: CandidateFilter = {
    ...base,
    sex: int(p.get('sex')),
    qual: int(p.get('qual')),
    age: int(p.get('age')),
    council: one(p.get('cm'), ['all', 'yes', 'no', 'unset'] as const, 'all'),
    photo: one(p.get('ph'), ['all', 'guid', 'noguid'] as const, 'all'),
  };
  return { tab, cand: viewOf(p, cand, CAND_KEYS), vill: blank(NO_VILLAGE_FILTER) };
}

export function writeAddress(
  tab: Kind,
  v: View<VillageFilter | CandidateFilter, string>,
  lang: string,
): string {
  const p = new URLSearchParams();
  if (lang === 'en') p.set('lang', 'en');
  p.set('tab', tab);
  const f = v.filter as Partial<CandidateFilter> & VillageFilter;
  const set = (k: string, val: string | number | null | undefined, none: unknown = null) => {
    if (val !== null && val !== undefined && val !== none && val !== '') p.set(k, String(val));
  };
  set('gov', f.gov);
  set('wil', f.wil);
  set('st', f.state, 'all');
  set('sex', f.sex);
  set('qual', f.qual);
  set('age', f.age);
  set('cm', f.council, 'all');
  set('ph', f.photo, 'all');
  set('q', f.q.trim());
  set('sort', v.sort.key);
  if (v.sort.key !== null && v.sort.desc) p.set('dir', 'desc');
  set('pg', v.page, 1);
  set('ps', v.size, PAGE_SIZE);
  return '?' + p.toString();
}


export type FailKind =
  'key' | 'gone' | 'bad' | 'big' | 'busy' | 'server' | 'refused' | 'timeout' | 'network';
export interface Failure {
  kind: FailKind;
  message: string | null;
  trace: string | null;
  status: number | null;
}

export function failureOf(e: unknown): Failure {
  const x = (e ?? {}) as {
    name?: unknown;
    status?: unknown;
    serverMessage?: unknown;
    traceId?: unknown;
  };
  const message = typeof x.serverMessage === 'string' ? x.serverMessage : null,
    trace = typeof x.traceId === 'string' ? x.traceId : null,
    status = typeof x.status === 'number' ? x.status : null;
  const of = (kind: FailKind): Failure => ({ kind, message, trace, status });
  if (x.name === 'TimeoutError') return of('timeout');
  if (x.name === 'ApiError') return of('refused');
  if (status === null) return of('network');
  if (status === 401) return of('key');
  if (status === 404) return of('gone');
  if (status === 413) return of('big');
  if (status === 429) return of('busy');
  if (status >= 500) return of('server');
  return of('bad');
}
