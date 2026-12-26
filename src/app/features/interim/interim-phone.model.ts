import type { ICand, IWil } from '../../domain/interim/interim';

export interface IpRow {
  c: ICand;
  w: number;
}
export interface IpBoard {
  rows: readonly IpRow[];
  other: { v: number; p: number | null } | null;
}
export function ipBoard(r: IWil): IpBoard {
  const most = r.cands.reduce((m, c) => Math.max(m, c.v), 0);
  return {
    rows: r.cands.map((c) => ({
      c,
      w: most > 0 ? Math.max(0, c.v / most) : 0,
    })),
    other: r.nota === null ? null : { v: r.nota, p: r.notaP },
  };
}

export const ipUrl = (base: string, gov: string, wil: number): string =>
  `${base}?screen=interim&region=${gov}&wil=${wil}`;
