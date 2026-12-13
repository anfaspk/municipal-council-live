import { candInitials, shareOf } from '../count/count';
import { PhotoPaths } from '../photo/photo-path';
import { cleanPics, samePics } from '../photo/photo-pics';
import { kept, keptList } from '../same';
import { num, Ref } from '../stats/stats';
import { name as nameOf } from '../format';
import { compareText } from '../locale';
import { shownGov, shownWil } from '../places/places';


export interface WinnerCandRow {
  p: number;
  c: { i: number; n: string; im?: string; imu?: string; ims?: string; imm?: string; iml?: string };
  v: number;
  vP?: string;
}
export interface WinnerWilRow {
  w: Ref;
  m: number;
  d: boolean;
  wCL: WinnerCandRow[];
}
export interface WinnerResp {
  r: Ref;
  wL: WinnerWilRow[];
}


export interface WCand {
  id: number;
  name: string;
  ini: string;
  pics: PhotoPaths | null;
  pos: number;
  votes: number | null;
  share: number | null;
}
export interface WWil {
  id: number;
  name: string;
  ar?: string;
  seats: number | null;
  published: boolean;
  winners: WCand[];
  unread?: true;
}
export interface WRegion {
  id: number;
  name: string;
  ar?: string;
  wils: WWil[];
}

const whole = (x: unknown): number | null => {
  const n = num(x);
  return n !== null && Number.isInteger(n) && n >= 1 ? n : null;
};

function keptCand(c: WCand, was: WCand | undefined): WCand {
  return kept(
    was && c.pics !== was.pics && samePics(c.pics, was.pics) ? { ...c, pics: was.pics } : c,
    was,
  );
}

function candOf(x: WinnerCandRow, k: number, n: number): WCand | null {
  if (!x?.c) return null;
  const name = x.c.n || '';
  return {
    id: x.c.i,
    name,
    ini: candInitials(name),
    pics: cleanPics(x.c),
    pos: whole(x.p) ?? n + k + 1,
    votes: num(x.v),
    share: shareOf(x.vP),
  };
}

const byName = (a: WWil, b: WWil): number => compareText(a.name, b.name) || a.id - b.id;

export function winnersOf(r: WinnerResp, prev: WRegion | null = null): WRegion {
  const old = new Map((prev?.wils ?? []).map((w) => [w.id, w]));
  const wils = (Array.isArray(r?.wL) ? r.wL : [])
    .filter((x) => x?.w)
    .map((x): WWil => {
      const rows = Array.isArray(x.wCL) ? x.wCL : [];
      const winners = rows
        .map((c, k) => candOf(c, k, rows.length))
        .filter((c): c is WCand => c !== null)
        .sort((a, b) => a.pos - b.pos);
      const was = old.get(x.w.i);
      const next: WWil = {
        id: x.w.i,
        name: shownWil(x.w.i, x.w.n || ''),
        ar: x.w.n || '',
        seats: whole(x.m),
        published: winners.length > 0,
        winners: was
          ? keptList(
              winners.map((c, i) => keptCand(c, was.winners[i])),
              was.winners,
            )
          : winners,
      };
      return kept(next, was);
    })
    .sort(byName);
  const id = r?.r?.i ?? prev?.id ?? 0;
  const next: WRegion = {
    id,
    name: (r?.r?.n && shownGov(id, r.r.n)) || prev?.name || '',
    ar: r?.r?.n || prev?.ar || '',
    wils: prev ? keptList(wils, prev.wils) : wils,
  };
  return prev ? kept(next, prev) : next;
}

export function relabelWinners(r: WRegion): WRegion {
  const wils = r.wils.map((w) => {
    const name = w.ar === undefined ? w.name : shownWil(w.id, w.ar);
    return name === w.name ? w : { ...w, name };
  });
  const sorted = keptList(wils.sort(byName), r.wils),
    name = r.ar ? shownGov(r.id, r.ar) : r.name;
  return sorted === r.wils && name === r.name ? r : { ...r, name, wils: sorted };
}

const NONE: WCand[] = [];
export interface WRow {
  id: number;
  ar: string;
  en?: string | undefined;
}
export function regionOf(
  id: number,
  name: string,
  rows: readonly WRow[],
  read: ReadonlyMap<number, WWil>,
  prev: WRegion | null = null,
): WRegion {
  const old = new Map((prev?.wils ?? []).map((w) => [w.id, w]));
  const wils = rows.map(
    (r): WWil =>
      read.get(r.id) ??
      kept(
        {
          id: r.id,
          name: nameOf(r),
          ar: r.ar,
          seats: null,
          published: false,
          winners: NONE,
          unread: true,
        },
        old.get(r.id),
      ),
  );
  const next: WRegion = { id, name, wils: prev ? keptList(wils, prev.wils) : wils };
  return prev ? kept(next, prev) : next;
}

export function announcedOf(r: WRegion | null): { done: number; all: number } {
  const wils = r?.wils ?? [];
  return { done: wils.filter((w) => w.published).length, all: wils.length };
}
export const allAnnounced = (r: WRegion | null): boolean => {
  const a = announcedOf(r);
  return a.all > 0 && a.done === a.all;
};
