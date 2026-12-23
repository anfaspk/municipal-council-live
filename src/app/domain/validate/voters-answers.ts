import {
  Voters,
  VtCount,
  VtCountResp,
  VtHour,
  VtHourResp,
  VtList,
  VtPlace,
  VtResp,
  VtScope,
  VtTinyResp,
  VtType,
} from '../voters/voters';
import { Checked, Notes } from './answers';
import { num, wholeId } from './figure';
import { cleanText } from './text';

const SCOPES: readonly VtScope[] = ['overall', 'region', 'wilayat', 'village'];
const KEY: Record<VtList, 'wTL' | 'eTL'> = { work: 'wTL', edu: 'eTL' };

function figure(notes: Notes, x: unknown, where: string): number | null {
  if (x === undefined) return null;
  const n = num(x);
  if (n !== null && Number.isFinite(n)) return Math.round(n);
  notes.add('fig:' + where, where + ' is not a count: ' + JSON.stringify(x) + ' (shown as —)');
  return null;
}
function countOf(notes: Notes, x: VtCountResp | undefined, where: string): VtCount {
  const c = {
    t: figure(notes, x?.v, where + '.v'),
    m: figure(notes, x?.vM, where + '.vM'),
    f: figure(notes, x?.vF, where + '.vF'),
  };
  if (c.t !== null && c.m !== null && c.f !== null && c.m + c.f !== c.t)
    notes.add('mf:' + where, where + ': men + women ≠ all');
  return c;
}
function placeOf(t: VtTinyResp | undefined): VtPlace | null {
  const id = wholeId(t?.i);
  return id === null ? null : { id, ar: cleanText(t?.n), en: cleanText(t?.nE) || undefined };
}
function typesOf(notes: Notes, list: unknown, where: string): VtType[] {
  if (!Array.isArray(list)) {
    notes.add('list:' + where, where + ': no list');
    return [];
  }
  const seen = new Set<number>(),
    out: VtType[] = [];
  for (const x of list as VtCountResp[]) {
    const id = wholeId(x?.i);
    if (id === null) {
      notes.add('type:' + where, where + ': a type without a whole id (left out)');
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      ar: cleanText(x.n),
      en: cleanText(x.nE),
      c: countOf(notes, x, where + '/' + id),
    });
  }
  return out;
}
function hourTypes(
  notes: Notes,
  list: unknown,
  types: readonly VtType[],
  where: string,
): VtCount[] {
  const by = new Map<number, VtCountResp>();
  if (Array.isArray(list))
    for (const x of list as VtCountResp[]) {
      const id = wholeId(x?.i);
      if (id === null || by.has(id)) continue;
      if (!types.some((t) => t.id === id))
        notes.add('htype:' + where, where + ': a type the list does not have (left out)');
      else by.set(id, x);
    }
  return types.map((t) => {
    const x = by.get(t.id);
    if (!x) {
      if (types.length) notes.add('hmiss:' + where, where + ': a type missing (read as 0)');
      return { t: 0, m: 0, f: 0 };
    }
    return countOf(notes, x, where + '/' + t.id);
  });
}
function adds(notes: Notes, parts: readonly VtCount[], whole: VtCount, where: string): void {
  for (const k of ['t', 'm', 'f'] as const) {
    const w = whole[k];
    if (w === null || parts.some((p) => p[k] === null)) continue;
    if (parts.reduce((a, p) => a + p[k]!, 0) !== w)
      notes.add('sum:' + where + k, where + ': the parts do not add up to the total (' + k + ')');
  }
}

export function checkVoters(r: VtResp): Checked<Voters> {
  const notes = new Notes('statistics/voter/type');
  notes.figures(r);
  const sc = SCOPES.includes(r?.sc as VtScope) ? (r.sc as VtScope) : null;
  if (!sc) notes.add('sc', 'unknown scope ' + JSON.stringify(r?.sc));
  if (r?.g !== 'all')
    notes.add('g', 'gender ' + JSON.stringify(r?.g) + ' (men and women not sent)');
  const total = countOf(notes, r?.v, 'v'),
    work = typesOf(notes, r?.wTL, 'wTL'),
    edu = typesOf(notes, r?.eTL, 'eTL');
  const hours: VtHour[] = [],
    seen = new Set<number>();
  for (const x of Array.isArray(r?.hPSL) ? (r.hPSL as VtHourResp[]) : []) {
    const h = wholeId(x?.pH);
    if (h === null || h < 0 || h > 23) {
      notes.add('hour', 'an hour row without a valid pH (left out)');
      continue;
    }
    if (seen.has(h)) continue;
    seen.add(h);
    const where = 'hPSL/' + h,
      c = countOf(notes, x, where),
      row: VtHour = {
        h,
        c,
        work: hourTypes(notes, x[KEY.work], work, where + '.wTL'),
        edu: hourTypes(notes, x[KEY.edu], edu, where + '.eTL'),
      };
    adds(notes, row.work, c, where + '.wTL');
    adds(notes, row.edu, c, where + '.eTL');
    hours.push(row);
  }
  if (!Array.isArray(r?.hPSL)) notes.add('hPSL', 'no hour list');
  hours.sort((a, b) => a.h - b.h);
  adds(
    notes,
    work.map((t) => t.c),
    total,
    'wTL',
  );
  adds(
    notes,
    edu.map((t) => t.c),
    total,
    'eTL',
  );
  adds(
    notes,
    hours.map((h) => h.c),
    total,
    'hPSL',
  );
  const scope = sc ?? 'overall';
  return {
    value: {
      scope,
      gov: scope === 'overall' ? null : placeOf(r?.r),
      wil: scope === 'wilayat' || scope === 'village' ? placeOf(r?.w) : null,
      vil: scope === 'village' ? placeOf(r?.vL) : null,
      lastVote: typeof r?.lV === 'string' ? cleanText(r.lV) : '',
      total,
      work,
      edu,
      hours,
    },
    issues: notes.issues,
  };
}
