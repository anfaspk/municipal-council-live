import { WILAYAT, shownWil, wilEn } from '../places/places';
import { kept } from '../same';
import { sumAges } from './age';
import { fillRegion } from './fill';
import { WilayatDetail } from './place';
import { sexUnreadOf } from './registered';
import { stampOf } from './stamp';
import { countsOf, figuresOf, Gov, RegionResp, votesOf, WilRow, wilRowsOf } from './stats';

export function govFromRegion(g: Gov, r: RegionResp, prev?: Gov): Gov {
  const old = prev ?? g,
    rows = (r.hPSWL || []).filter((x) => x && x.w),
    lists = rows.map((x) => x.hPSL),
    flat = lists.every(Array.isArray) ? lists.flat() : null,
    reg = g.reg > 0 ? { t: g.reg, m: g.regM, f: g.regF } : countsOf(r.r),
    wils = wilRowsOf(fillRegion(g.apiId, r, [old]), old.wils);
  return kept(
    {
      ...g,
      reg: reg.t,
      regM: reg.m,
      regF: reg.f,
      sexUnread: g.reg > 0 ? g.sexUnread : sexUnreadOf(r.r),
      ...votesOf(flat, old),
      ages: sumAges(flat, old.ages),
      pop: figuresOf(r.p, old.pop),
      at: stampOf(r.lV) ?? old.at,
      wil: wils.map((w) => w.name),
      wils,
    },
    prev,
  );
}

export function wilRowFrom(id: number, d: WilayatDetail, row?: WilRow): WilRow {
  const told = d.sexUnread && row && row.reg > 0 && !row.sexUnread ? row : null;
  const ar = row?.ar ?? WILAYAT.find((w) => w.id === id)?.ar ?? '';
  return kept(
    {
      id,
      name: row?.name ?? shownWil(id, ar),
      ar,
      en: row?.en ?? wilEn(id),
      reg: d.reg.t,
      regM: told?.regM ?? d.reg.m,
      regF: told?.regF ?? d.reg.f,
      sexUnread: told ? undefined : d.sexUnread,
      voted: d.voted,
      votedM: d.votedM,
      votedF: d.votedF,
      hours: d.hours,
      ages: d.ages ?? row?.ages ?? null,
    },
    row,
  );
}

export function withFocus(
  govs: Gov[],
  own: ReadonlyMap<string, Gov>,
  rows: ReadonlyMap<number, WilRow>,
): Gov[] {
  if (!own.size && !rows.size) return govs;
  let changed = false;
  const out = govs.map((g0) => {
    const g = own.get(g0.id) ?? g0;
    let wils = g.wils;
    if (rows.size && g.wils.some((w) => rows.has(w.id)))
      wils = g.wils.map((w) => rows.get(w.id) ?? w);
    if (g === g0 && wils === g.wils) return g0;
    changed = true;
    return wils === g.wils ? g : { ...g, wils, wil: wils.map((w) => w.name) };
  });
  return changed ? out : govs;
}
