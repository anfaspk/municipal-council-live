import { type ICand, type IWil, raceOfInterim } from '../../domain/interim/interim';

export interface IpRow {
  c: ICand;
  w: number;
  seat: number | null;
}
export interface IpBoard {
  rows: readonly IpRow[];
  tied: boolean;
  other: { v: number; p: number | null } | null;
}
export function ipBoard(r: IWil): IpBoard {
  const race = raceOfInterim(r),
    seat = new Map(race.leaders.map((c, k) => [c.id, k + 1])),
    most = r.cands.reduce((m, c) => Math.max(m, c.v), 0);
  return {
    rows: r.cands.map((c) => ({
      c,
      w: most > 0 ? Math.max(0, c.v / most) : 0,
      seat: seat.get(c.id) ?? null,
    })),
    tied: race.tied,
    other: r.nota === null ? null : { v: r.nota, p: r.notaP },
  };
}

export const ipUrl = (base: string, gov: string, wil: number): string =>
  `${base}?screen=interim&region=${gov}&wil=${wil}`;
