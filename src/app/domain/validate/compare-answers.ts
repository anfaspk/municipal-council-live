import {
  AGE_BANDS,
  CMP_CODES,
  CmpCode,
  CmpElection,
  CmpElectionResp,
  CmpFigures,
  CmpHour,
  CmpRegResp,
  CmpResp,
  CmpScope,
  CmpTinyResp,
  CmpUnit,
  CmpUnitResp,
  CmpVotedResp,
  Comparison,
  Place,
  Split,
  Votes,
} from '../compare/compare';
import { Checked, Notes } from './answers';
import { num, wholeId } from './figure';
import { cleanText } from './text';

const SCOPES: readonly CmpScope[] = ['overall', 'region', 'wilayat'];

function count(notes: Notes, x: unknown, where: string): number {
  const n = num(x);
  if (n !== null && Number.isFinite(n)) return Math.round(n);
  notes.add('fig:' + where, where + ' is not a count: ' + JSON.stringify(x) + ' (read as 0)');
  return 0;
}
const splitOf = (notes: Notes, r: CmpRegResp | undefined, where: string): Split => ({
  t: count(notes, r?.t, where + '.t'),
  m: count(notes, r?.m, where + '.m'),
  f: count(notes, r?.f, where + '.f'),
});
function votesOf(notes: Notes, v: CmpVotedResp | undefined, where: string): Votes {
  const k = (key: string) => count(notes, v?.[key], where + '.' + key);
  return {
    t: k('v'),
    m: k('vM'),
    f: k('vF'),
    ages: AGE_BANDS.map((a) => ({ t: k('v' + a), m: k('vM' + a), f: k('vF' + a) })),
  };
}
function hoursOf(notes: Notes, list: unknown, where: string): CmpHour[] {
  if (!Array.isArray(list)) {
    if (list !== undefined) notes.add('hours:' + where, where + ': hPSL is not a list');
    return [];
  }
  const by = new Map<number, CmpHour>();
  for (const row of list as CmpVotedResp[]) {
    const h = wholeId(row?.['pH']);
    if (h === null || h < 0 || h > 23) {
      notes.add('hour:' + where, where + ': an hour row without a valid pH (left out)');
      continue;
    }
    if (by.has(h)) continue;
    by.set(h, {
      h,
      t: count(notes, row['v'], where + '.v'),
      m: count(notes, row['vM'], where + '.vM'),
      f: count(notes, row['vF'], where + '.vF'),
    });
  }
  return [...by.values()].sort((a, b) => a.h - b.h);
}
function figuresOf(
  notes: Notes,
  x: { vDA?: unknown; v?: CmpVotedResp; hPSL?: unknown },
  reg: CmpRegResp | undefined,
  where: string,
): CmpFigures {
  const v = votesOf(notes, x.v, where + '.v');
  if (typeof x.vDA !== 'boolean') notes.add('vda:' + where, where + ': vDA is not a boolean');
  return {
    has: typeof x.vDA === 'boolean' ? x.vDA : v.t > 0,
    reg: splitOf(notes, reg, where + '.r'),
    v,
    hours: hoursOf(notes, x.hPSL, where),
  };
}
function placeOf(t: CmpTinyResp | undefined): Place | null {
  const id = wholeId(t?.i);
  return id === null ? null : { id, ar: cleanText(t?.n) };
}
function unitsOf(notes: Notes, list: unknown, gov: boolean, where: string): CmpUnit[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<number>(),
    out: CmpUnit[] = [];
  for (const u of list as CmpUnitResp[]) {
    const p = placeOf((gov ? u?.r : u?.w) as CmpTinyResp | undefined);
    if (!p) {
      notes.add('unit:' + where, where + ': a unit without a whole id (left out)');
      continue;
    }
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const reg = (gov ? u.reg : u.r) as CmpRegResp | undefined;
    out.push({ ...p, ...figuresOf(notes, u, reg, where + '/' + p.id) });
  }
  return out;
}

export function checkComparison(r: CmpResp): Checked<Comparison> {
  const notes = new Notes('statistics/comparison');
  notes.figures(r);
  const sc = SCOPES.includes(r?.sc as CmpScope) ? (r.sc as CmpScope) : null;
  if (!sc) notes.add('sc', 'unknown scope ' + JSON.stringify(r?.sc));
  const scope = sc ?? 'overall';
  const els: CmpElection[] = [],
    seen = new Set<CmpCode>();
  for (const e of Array.isArray(r?.eL) ? (r.eL as CmpElectionResp[]) : []) {
    const code = CMP_CODES.find(
      (c) => c === (typeof e?.e?.c === 'string' ? e.e.c.trim().toUpperCase() : ''),
    );
    if (!code) {
      notes.add(
        'code:' + String(e?.e?.c),
        'an election with an unknown code ' + JSON.stringify(e?.e?.c) + ' (left out)',
      );
      continue;
    }
    if (seen.has(code)) continue;
    seen.add(code);
    const year = wholeId(e.e?.y),
      day = typeof e.e?.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.e.d) ? e.e.d : '';
    els.push({
      id: wholeId(e.e?.i) ?? CMP_CODES.indexOf(code) + 1,
      code,
      ar: cleanText(e.e?.n),
      en: cleanText(e.e?.nE),
      term: cleanText(e.e?.t),
      year: year ?? (day ? +day.slice(0, 4) : 0),
      day,
      lastVote: typeof e.lV === 'string' ? cleanText(e.lV) : '',
      ...figuresOf(notes, e, e.r, code),
      units:
        scope === 'overall'
          ? unitsOf(notes, e.hPSRL, true, code)
          : scope === 'region'
            ? unitsOf(notes, e.hPSWL, false, code)
            : [],
    });
  }
  if (!Array.isArray(r?.eL)) notes.add('eL', 'no election list');
  els.sort((a, b) => CMP_CODES.indexOf(a.code) - CMP_CODES.indexOf(b.code));
  return {
    value: {
      scope,
      gov: scope === 'overall' ? null : placeOf(r?.r),
      wil: scope === 'wilayat' ? placeOf(r?.w) : null,
      elections: els,
    },
    issues: notes.issues,
  };
}
