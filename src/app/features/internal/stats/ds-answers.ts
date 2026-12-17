import { Checked, Notes } from '../../../domain/validate/answers';
import { num, wholeId } from '../../../domain/validate/figure';
import { cleanText } from '../../../domain/validate/text';
import {
  DsCount,
  DsCountResp,
  DsHour,
  DsHourResp,
  DsItem,
  DsResp,
  DsStats,
  DsTab,
  DsTrio,
} from './ds.types';

const ROUTE: Record<DsTab, string> = {
  dis: 'statistics/disability',
  year: 'statistics/voter/regyear',
};
const LIST: Record<DsTab, { list: 'dTL' | 'yL'; id: 'i' | 'y' }> = {
  dis: { list: 'dTL', id: 'i' },
  year: { list: 'yL', id: 'y' },
};

function figure(notes: Notes, x: unknown, where: string): number | null {
  if (x === undefined) return null;
  const n = num(x);
  if (n !== null && Number.isFinite(n)) return Math.round(n);
  notes.add('fig:' + where, where + ' is not a count: ' + JSON.stringify(x) + ' (shown as —)');
  return null;
}
function trio(notes: Notes, o: DsCountResp | undefined, k: string, where: string): DsTrio {
  const c = {
    t: figure(notes, o?.[k], where + '.' + k),
    m: figure(notes, o?.[k + 'M'], where + '.' + k + 'M'),
    f: figure(notes, o?.[k + 'F'], where + '.' + k + 'F'),
  };
  if (c.t !== null && c.m !== null && c.f !== null && c.m + c.f !== c.t)
    notes.add('mf:' + where + k, where + '.' + k + ': men + women ≠ all');
  return c;
}
const le = (a: number | null, b: number | null): boolean => a === null || b === null || a <= b;
function countOf(notes: Notes, tab: DsTab, o: DsCountResp | undefined, where: string): DsCount {
  const n: DsCount = {
    c: tab === 'dis' ? trio(notes, o, 'c', where) : null,
    r: trio(notes, o, 'r', where),
    v: trio(notes, o, 'v', where),
    nV: trio(notes, o, 'nV', where),
  };
  if (!le(n.v.t, n.r.t) || !le(n.r.t, n.c?.t ?? null))
    notes.add('order:' + where, where + ': voted > registered, or registered > citizens');
  return n;
}
function itemsOf(notes: Notes, tab: DsTab, list: unknown): DsItem[] {
  const { list: key, id: idKey } = LIST[tab];
  if (!Array.isArray(list)) {
    notes.add('list', key + ': no list');
    return [];
  }
  const seen = new Set<number>(),
    out: DsItem[] = [];
  for (const x of list as DsCountResp[]) {
    const id = wholeId(x?.[idKey]);
    if (id === null) {
      notes.add('item', key + ': an item without a whole ' + idKey + ' (left out)');
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      ar: cleanText(x.n),
      en: cleanText(x.nE),
      n: countOf(notes, tab, x, key + '/' + id),
    });
  }
  return out;
}
function hourItems(
  notes: Notes,
  tab: DsTab,
  list: unknown,
  items: readonly DsItem[],
  where: string,
): DsTrio[] {
  const idKey = LIST[tab].id,
    by = new Map<number, DsCountResp>();
  if (Array.isArray(list))
    for (const x of list as DsCountResp[]) {
      const id = wholeId(x?.[idKey]);
      if (id === null || by.has(id)) continue;
      if (!items.some((t) => t.id === id))
        notes.add('hitem:' + where, where + ': an item the list does not have (left out)');
      else by.set(id, x);
    }
  return items.map((t) => {
    const x = by.get(t.id);
    if (!x) {
      notes.add('hmiss:' + where, where + ': an item missing (read as 0)');
      return { t: 0, m: 0, f: 0 };
    }
    return trio(notes, x, 'v', where + '/' + t.id);
  });
}
function adds(notes: Notes, parts: readonly DsTrio[], whole: DsTrio, where: string): void {
  for (const k of ['t', 'm', 'f'] as const) {
    const w = whole[k];
    if (w === null || parts.some((p) => p[k] === null)) continue;
    if (parts.reduce((a, p) => a + p[k]!, 0) !== w)
      notes.add('sum:' + where + k, where + ': the parts do not add up to the total (' + k + ')');
  }
}

export function checkDs(tab: DsTab, r: DsResp, asked = true): Checked<DsStats> {
  const notes = new Notes(ROUTE[tab]),
    key = LIST[tab].list;
  notes.figures(r);
  if (r?.g !== 'all')
    notes.add('g', 'gender ' + JSON.stringify(r?.g) + ' (men and women not sent)');
  const total = countOf(notes, tab, r?.t, 't'),
    items = itemsOf(notes, tab, r?.[key]);
  for (const k of ['c', 'r', 'v', 'nV'] as const) {
    const whole = total[k];
    if (whole)
      adds(
        notes,
        items.map((x) => x.n[k] ?? { t: null, m: null, f: null }),
        whole,
        key + '.' + k,
      );
  }
  const hours: DsHour[] = [],
    seen = new Set<number>();
  for (const x of Array.isArray(r?.hPSL) ? (r.hPSL as DsHourResp[]) : []) {
    const h = wholeId(x?.pH);
    if (h === null || h < 0 || h > 23) {
      notes.add('hour', 'an hour row without a valid pH (left out)');
      continue;
    }
    if (seen.has(h)) continue;
    seen.add(h);
    const where = 'hPSL/' + h,
      row: DsHour = {
        h,
        v: trio(notes, x, 'v', where),
        items: hourItems(notes, tab, x[key], items, where + '.' + key),
      };
    adds(notes, row.items, row.v, where);
    hours.push(row);
  }
  if (asked && !Array.isArray(r?.hPSL)) notes.add('hPSL', 'no hour list');
  hours.sort((a, b) => a.h - b.h);
  if (asked)
    adds(
      notes,
      hours.map((h) => h.v),
      total.v,
      'hPSL',
    );
  return {
    value: {
      tab,
      lastVote: typeof r?.lV === 'string' ? cleanText(r.lV) : '',
      total,
      items,
      hours,
    },
    issues: notes.issues,
  };
}
