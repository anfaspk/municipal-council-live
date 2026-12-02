import { AGE_BANDS, CmpElection, share, Split, turnoutOf } from '../../domain/compare/compare';
import { digits } from '../../domain/format';

/* Voters by age and sex for one election (the card under the volume card on a wilayat):
   the men's and women's votes in each band, the register and the votes by sex.
   Pure, no Angular. */

export interface PyrSide {
  n: number;
  /* The bar's length: the count against the largest cell of either sex. */
  k: number;
  /* The share of that sex's voters who are in this band. */
  share: number | null;
  /* The band with the most voters of that sex. */
  top: boolean;
}
export interface PyrRow {
  band: number;
  over: boolean;
  label: string;
  m: PyrSide;
  f: PyrSide;
  womenShare: number | null;
}
export interface Pyramid {
  has: boolean;
  rows: PyrRow[];
  reg: Split;
  v: Split;
  regShare: { m: number | null; f: number | null };
  turnout: { m: number | null; f: number | null };
}

export function pyramidOf(e: CmpElection): Pyramid {
  const cells = e.v.ages,
    max = Math.max(1, ...cells.flatMap((c) => [c.m, c.f])),
    topM = Math.max(0, ...cells.map((c) => c.m)),
    topF = Math.max(0, ...cells.map((c) => c.f));
  const side = (n: number, whole: number, top: number): PyrSide => ({
    n,
    k: e.has ? n / max : 0,
    share: share(n, whole, e.has),
    top: e.has && n > 0 && n === top,
  });
  const rows = AGE_BANDS.map((band, i) => {
    const c = cells[i] ?? { t: 0, m: 0, f: 0 };
    return {
      band,
      over: band === 71,
      label: band === 71 ? digits(70) : digits(band) + '–' + digits(band + 9),
      m: side(c.m, e.v.m, topM),
      f: side(c.f, e.v.f, topF),
      womenShare: share(c.f, c.m + c.f, e.has),
    };
  });
  return {
    has: e.has,
    rows,
    reg: e.reg,
    v: e.v,
    regShare: { m: share(e.reg.m, e.reg.t), f: share(e.reg.f, e.reg.t) },
    turnout: { m: turnoutOf(e, 'm'), f: turnoutOf(e, 'f') },
  };
}

/* The election the card opens on: the one picked while it is shown and has votes, else the
   newest with votes, else the newest. */
export function pyrPick<T extends { code: string; has: boolean }>(
  els: readonly T[],
  picked: string | null,
): T | null {
  const ok = els.find((e) => e.code === picked && e.has);
  if (ok) return ok;
  for (let i = els.length - 1; i >= 0; i--) if (els[i]!.has) return els[i]!;
  return els[els.length - 1] ?? null;
}
