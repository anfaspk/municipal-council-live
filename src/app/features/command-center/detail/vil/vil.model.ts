import { pctOf } from '../../../../domain/format';
import { Age, AGE_BANDS, ageLabel, villageAges, VillageAgeRow } from '../../../../domain/stats/age';
import { VillageDetail } from '../../../../domain/stats/place';
import { Village } from '../../../../domain/stats/stats';
import { turnout } from '../../../../domain/stats/turnout';
import { ageBarsModel } from '../parts/age.model';

export function vilTurnout(d: VillageDetail | undefined, row: Village | undefined): number | null {
  if (d) return d.reg.t > 0 ? turnout({ reg: d.reg.t, voted: d.voted.t }) : null;
  return row ? row.t : null;
}

const NONE = { v: null, m: null, f: null };
export const NO_AGES: readonly VillageAgeRow[] = AGE_BANDS.map((band) => ({
  band,
  voted: { band, ...NONE },
  not: { band, ...NONE },
  t: null,
  tM: null,
  tF: null,
}));

export const vilAges = (d: VillageDetail): readonly VillageAgeRow[] =>
  d.ages ? villageAges(d.ages.voted, d.ages.not) : NO_AGES;

export interface AgeTop {
  label: string;
  share: string;
}
export interface VilFacts {
  all: AgeTop | null;
  m: AgeTop | null;
  f: AgeTop | null;
}

function topOf(ages: Age | null, key: 'm' | 'f'): AgeTop | null {
  let sum = 0,
    top: { band: Age[number]['band']; n: number } | null = null;
  for (const r of ages ?? []) {
    const n = r[key];
    if (n === null) return null;
    sum += n;
    if (!top || n > top.n) top = { band: r.band, n };
  }
  return top && sum > 0 ? { label: ageLabel(top.band), share: pctOf(top.n, sum) } : null;
}
export function vilFacts(ages: Age | null): VilFacts {
  return { all: ageBarsModel(ages).top, m: topOf(ages, 'm'), f: topOf(ages, 'f') };
}

export function vilList(
  list: readonly Village[],
  vid: number,
  own: (id: number) => VillageDetail | undefined,
): Village[] {
  return list.map((v) => {
    const d = own(v.id);
    if (!d || !(d.reg.t > 0) || (v.id !== vid && d.voted.t <= v.voted)) return v;
    const at = { reg: d.reg.t, voted: d.voted.t };
    return { ...v, ...at, vM: d.voted.m, vF: d.voted.f, t: turnout(at) };
  });
}
