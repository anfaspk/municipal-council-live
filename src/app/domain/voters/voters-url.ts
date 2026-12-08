import { VT_DEFAULTS, VtFilters } from './voters-view';

export interface VtQuery {
  filters: VtFilters;
  vil: number | null;
}

const HOURS = /^(\d{1,2})-(\d{1,2})$/;
const ID = /^-?\d{1,9}$/;

export function parseVotersQuery(search: string): VtQuery {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return { filters: { ...VT_DEFAULTS }, vil: null };
  }
  const g = q.get('g'),
    h = HOURS.exec(q.get('h') ?? ''),
    lit = q.get('lit'),
    hm = q.get('hm'),
    vil = q.get('vil');
  const from = h ? +h[1]! : -1,
    to = h ? +h[2]! : -1;
  return {
    filters: {
      ...VT_DEFAULTS,
      sex: g === 'm' || g === 'f' ? g : 'all',
      by: q.get('by') === 'edu' ? 'edu' : 'work',
      show: q.get('show') === 'pct' ? 'pct' : 'count',
      sort: q.get('sort') === 'most' ? 'most' : 'api',
      hours: h && from <= to && to <= 23 ? { from, to } : null,
      lit: lit !== null && /^\d{1,4}$/.test(lit) ? +lit : null,
      hm: hm === 'cum' || hm === 'mix' ? hm : 'each',
      stack: q.get('st') === 'sex' ? 'sex' : 'type',
    },
    vil: vil !== null && ID.test(vil) && +vil !== 0 ? +vil : null,
  };
}

export function votersQuery(f: VtFilters, vil: number | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (vil !== null) out['vil'] = String(vil);
  if (f.sex !== 'all') out['g'] = f.sex;
  if (f.by !== 'work') out['by'] = f.by;
  if (f.show !== 'count') out['show'] = f.show;
  if (f.sort !== 'api') out['sort'] = f.sort;
  if (f.hours) out['h'] = f.hours.from + '-' + f.hours.to;
  if (f.lit !== null) out['lit'] = String(f.lit);
  if (f.hm !== 'each') out['hm'] = f.hm;
  if (f.stack !== 'type') out['st'] = f.stack;
  return out;
}
