import { ICand, IWil } from '../../domain/interim/interim';
import { SPLIT_GOV } from './tv-slide.model';

export const INT_STEP = 15 * 1000,
  INT_FROM = SPLIT_GOV * 1000 + 2600;
export const interimDuration = (wilayat: number): number =>
  INT_FROM + Math.max(1, wilayat) * INT_STEP;

export interface InterimRow {
  id: number;
  name: string;
  i: number;
  wil: IWil | null;
  seats: number;
  cands: { c: ICand; w: number }[];
  other: { v: number; vP: number | null; w: number } | null;
}
export interface InterimGov {
  rows: InterimRow[];
  loaded: number;
  votes: number;
}
const bar = (votes: number, most: number): number =>
  most > 0 ? Math.min(1, Math.max(0, votes / most)) : 0;

export function interimRow(w: { id: number; name: string; i: number }, r?: IWil): InterimRow {
  if (!r) return { ...w, wil: null, seats: 0, cands: [], other: null };
  const most = r.cands.reduce((m, c) => Math.max(m, c.v), 0);
  return {
    id: w.id,
    name: r.name || w.name,
    i: w.i,
    wil: r,
    seats: r.seats ?? 0,
    cands: r.cands.map((c) => ({ c, w: bar(c.v, most) })),
    other: r.nota === null ? null : { v: r.nota, vP: r.notaP, w: bar(r.nota, most) },
  };
}

export function interimGov(
  wil: readonly { id: number; name: string; i: number }[],
  res: ReadonlyMap<number, IWil>,
): InterimGov {
  const rows = wil.map((w) => interimRow(w, res.get(w.id)));
  return {
    rows,
    loaded: rows.filter((r) => r.wil).length,
    votes: rows.reduce((n, r) => n + (r.wil?.votes ?? 0), 0),
  };
}
