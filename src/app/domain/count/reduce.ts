import { GEO } from '../geo/geo.data';
import { photoSrc } from '../photo-src';
import { LARGE_PHOTOS } from '../photo-size';
import { num, placeName } from '../stats/stats';
import { cleanText } from '../validate/text';
import { govEn, shownWil, wilEn } from '../places/places';
import {
  candInitials,
  CCand,
  CCandRow,
  CGov,
  CountOverallResp,
  CountRegionResp,
  countRace,
  CountWilayatResp,
  CWil,
  CWilRow,
  figsOf,
  hasConflict,
  noShare,
  published,
  shareOf,
  SHOW_WINNERS,
  statusOf,
  tieDrawn,
} from './count';
type PhotoPaths = { imu?: string; ims?: string; imm?: string; iml?: string } | null | undefined;
const PHOTO_FIELDS = LARGE_PHOTOS
  ? (['iml', 'imm', 'imu'] as const)
  : (['imm', 'iml', 'imu'] as const);
const THUMB_FIELDS = LARGE_PHOTOS
  ? (['iml', 'imm', 'imu', 'ims'] as const)
  : (['ims', 'imm', 'imu', 'iml'] as const);
const firstOf = (
  c: PhotoPaths,
  fields: readonly (keyof NonNullable<PhotoPaths>)[],
): string | undefined => {
  for (const k of fields) {
    const u = photoSrc(c?.[k]);
    if (u) return u;
  }
  return undefined;
};
export const photoOf = (c?: PhotoPaths): string | undefined => firstOf(c, PHOTO_FIELDS);
export const thumbOf = (c?: PhotoPaths): string | undefined => firstOf(c, THUMB_FIELDS);
const place = (x: unknown): number | null => {
  const n = num(x);
  return n !== null && n >= 1 && Number.isInteger(n) ? n : null;
};
export interface CountAnswers {
  overall?: CountOverallResp;
  regions?: ReadonlyMap<number, CountRegionResp>;
  details?: ReadonlyMap<number, CountWilayatResp>;
}

export type KeepList = (wid: number) => boolean;
const NONE: KeepList = () => false;

export function reduceCount(
  prev: CGov[],
  answers: CountAnswers,
  winners = SHOW_WINNERS,
  keep = NONE,
): CGov[] {
  let govs = prev;
  const { overall, regions, details } = answers;
  if (overall)
    govs = withGovs(
      govs,
      (overall.cIRL || []).filter((x) => x && x.r),
    );
  if (regions)
    govs = mapList(govs, (g) => {
      const r = regions.get(g.apiId);
      return r
        ? withRows(
            g.unread ? { ...g, unread: false } : g,
            (r.cIWL || []).filter((row) => row && row.w),
            false,
            winners,
            keep,
          )
        : g;
    });
  if (details)
    govs = mapList(govs, (g) => {
      const rows = g.wil
        .map((w) => details.get(w.id))
        .filter((row): row is CountWilayatResp => !!row);
      return rows.length ? withRows(g, rows, true, winners, keep) : g;
    });
  return govs;
}
export function blankWil(gid: string, id: number, n: string): CWil {
  return {
    id,
    gid,
    n: shownWil(id, n),
    ar: n,
    en: wilEn(id),
    cast: 0,
    counted: 0,
    m: 0,
    f: 0,
    st: 'await',
    seats: 0,
    pt: (GEO.wilPt[gid] || []).find((x) => x.i === id)?.c || null,
    cands: [],
    leaders: [],
    nota: 0,
    notaP: null,
    conflict: null,
    drawn: false,
    published: false,
    detail: false,
    behind: false,
  };
}

function withGovs(govs: CGov[], rows: CountOverallResp['cIRL']): CGov[] {
  const out = govs.slice(),
    at = new Map<number, number>();
  out.forEach((g, i) => {
    if (!at.has(g.apiId)) at.set(g.apiId, i);
  });
  rows.forEach((row) => {
    const r = row.r,
      n = placeName(r.n),
      i = at.get(r.i),
      sum = figsOf(row) ?? undefined;
    if (i === undefined) {
      at.set(r.i, out.length);
      out.push({ id: String(r.i), apiId: r.i, ar: n, en: govEn(r.i), wil: [], sum, unread: true });
      return;
    }
    const g = out[i]!,
      ar = n || g.ar,
      figs = sum && !(g.sum && sameFields(sum, g.sum)) ? sum : g.sum;
    if (ar !== g.ar || figs !== g.sum) out[i] = { ...g, ar, sum: figs };
  });
  return sameList(out, govs) ? govs : out;
}

function withRows(
  g: CGov,
  rows: CWilRow[],
  detail: boolean,
  winners: boolean,
  keep: KeepList,
): CGov {
  const wil = g.wil.slice(),
    at = new Map<number, number>();
  wil.forEach((w, i) => {
    if (!at.has(w.id)) at.set(w.id, i);
  });
  rows.forEach((row) => {
    const n = placeName(row.w.n),
      i = at.get(row.w.i);
    if (i === undefined) {
      at.set(row.w.i, wil.length);
      wil.push(applyRow(blankWil(g.id, row.w.i, n), row, detail, winners, keep));
      return;
    }
    const old = wil[i]!,
      w = !detail && n && old.ar !== n ? { ...old, n: shownWil(old.id, n), ar: n } : old;
    wil[i] = applyRow(w, row, detail, winners, keep);
  });
  return sameList(wil, g.wil) ? g : { ...g, wil };
}

export function sameCands(
  r: Pick<CWilRow, 'lCL' | 'wCL'>,
  list: readonly { id: string; v: number; rank: number }[],
): boolean {
  const by = new Map(list.map((c) => [c.id, c])),
    elected = !r.lCL?.length;
  return ((elected ? r.wCL : r.lCL) || [])
    .filter((x) => x && x.c)
    .every((x) => {
      const c = by.get(String(x.c.i));
      return c
        ? (num(x.v) ?? c.v) === c.v && (place(x.p) ?? c.rank) === c.rank
        : elected && list.length > 0;
    });
}

function applyRow(w: CWil, r: CWilRow, detail: boolean, winners: boolean, keep: KeepList): CWil {
  const lcl = r.lCL || [],
    wcl = r.wCL || [],
    named = lcl.length ? lcl : wcl,
    counted = num(r.c?.t) ?? w.counted;
  const drawn = tieDrawn(r),
    older =
      !detail &&
      w.detail &&
      (w.behind ||
        counted !== w.counted ||
        !sameCands(r, w.cands) ||
        (drawn && !w.drawn && !named.length)),
    drop = older && (named.length ? !keep(w.id) : !counted),
    whole = detail || (w.detail && !drop),
    known = drop ? { nota: 0, notaP: null } : w;
  let cands = drop ? [] : w.cands;
  if (detail || (!whole && named.length)) cands = mergeCands(w.cands, named);
  cands = markWinners(cands, wcl, w.cands);
  if (sameList(cands, w.cands)) cands = w.cands;
  const text = (r.cFT || '').trim(),
    res = r.cFRS || '';
  const conflict =
    published(r) || !hasConflict(r) || drawn
      ? null
      : w.conflict && w.conflict.text === text && w.conflict.res === res
        ? w.conflict
        : { text, res };
  const nota = detail ? (num(r.nV?.v) ?? w.nota) : known.nota;
  const next: CWil = {
    ...w,
    seats: place(r.m) ?? w.seats,
    cast: num(r.v?.t) ?? w.cast,
    counted,
    m: num(r.v?.m) ?? w.m,
    f: num(r.v?.f) ?? w.f,
    st: statusOf(r, winners, counted),
    conflict,
    drawn,
    published: published(r),
    cands,
    nota,
    notaP: detail
      ? nota === w.nota && noShare(r.nV?.vP)
        ? w.notaP
        : shareOf(r.nV?.vP)
      : known.notaP,
    detail: whole,
    behind: older && !drop,
  };
  const leaders = countRace(next).top.map((c) => c.id);
  next.leaders = sameList(leaders, w.leaders) ? w.leaders : leaders;
  return sameFields(next, w) ? w : next;
}
function mergeCands(cands: CCand[], rows: CCandRow[]): CCand[] {
  const by = new Map(cands.map((c) => [c.id, c]));
  const out = rows
    .filter((r) => r && r.c)
    .map((r): CCand => {
      const id = String(r.c.i),
        c = by.get(id),
        v = num(r.v) ?? c?.v ?? 0,
        rank = place(r.p) ?? c?.rank ?? 0,
        vP = noShare(r.vP) && c && c.v === v ? c.vP : shareOf(r.vP);
      if (c) {
        const photo = photoOf(r.c) ?? c.photo,
          thumb = thumbOf(r.c) ?? c.thumb;
        return c.v === v && c.rank === rank && c.vP === vP && c.photo === photo && c.thumb === thumb
          ? c
          : { ...c, v, rank, vP, photo, thumb };
      }
      const nm = cleanText(r.c.n);
      return {
        id,
        ar: nm,
        ini: candInitials(nm),
        v,
        vP,
        rank,
        win: 0,
        photo: photoOf(r.c),
        thumb: thumbOf(r.c),
      };
    });
  return sameList(out, cands) ? cands : out;
}
function markWinners(cands: CCand[], rows: CCandRow[], before: CCand[]): CCand[] {
  const valid = (rows || []).filter((r) => r && r.c),
    seat = new Map(valid.map((r, i) => [String(r.c.i), place(r.p) ?? i + 1]));
  const known = new Set(cands.map((c) => c.id)),
    miss = valid.filter((r) => !known.has(String(r.c.i)));
  const all = miss.length ? cands.concat(mergeCands(before, miss)) : cands;
  const out = all.map((c) => {
    const win = seat.get(c.id) || 0;
    return c.win === win ? c : { ...c, win };
  });
  return sameList(out, cands) ? cands : out;
}
function mapList<T>(list: T[], fn: (x: T) => T): T[] {
  const out = list.map(fn);
  return sameList(out, list) ? list : out;
}
function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
function sameFields<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).every((k) => a[k] === b[k]);
}
