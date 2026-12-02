import { pctNum, pctOf } from '../../../../domain/format';
import { Registered } from '../../../../domain/stats/registered';
import { Counts, Figures } from '../../../../domain/stats/stats';
import { yetOf } from '../../../../domain/stats/turnout';
import { clamp, r2 } from '../charts/chart';

export type FlowKey = 'pop' | 'reg' | 'voted' | 'not';
export interface FlowStep {
  key: FlowKey;
  t: number | null;
  m: number | null;
  f: number | null;
  km: number | null;
  of: string | null;
}

const step = (key: FlowKey, x: Figures, of: string | null): FlowStep => ({
  key,
  t: x.t,
  m: x.m,
  f: x.f,
  km: x.m !== null && x.f !== null && x.m + x.f > 0 ? r2(x.m / (x.m + x.f)) : null,
  of,
});
const rest = (reg: number | null, voted: number): number | null =>
  reg === null ? null : yetOf(reg, voted);
const shareOf = (part: number | null, whole: number | null): string | null =>
  part === null || whole === null || !(whole > 0) ? null : pctOf(part, whole);

export function flowModel(
  pop: Figures | null | undefined,
  reg: Registered,
  voted: Counts,
  not?: Counts,
): FlowStep[] {
  const yet: Figures = not ?? {
    t: yetOf(reg.t, voted.t),
    m: rest(reg.m, voted.m),
    f: rest(reg.f, voted.f),
  };
  return [
    step('pop', pop ?? { t: null, m: null, f: null }, null),
    step('reg', reg, shareOf(reg.t, pop?.t ?? null)),
    step('voted', voted, shareOf(voted.t, reg.t)),
    step('not', yet, shareOf(yet.t, reg.t)),
  ];
}

export interface GenderRate {
  t: number | null;
  txt: string | null;
  voted: number;
  reg: number | null;
  k: number;
}
export interface Gender {
  m: string | null;
  f: string | null;
  km: number | null;
  gap: string | null;
  lead: 'm' | 'f' | null;
  rate: { m: GenderRate; f: GenderRate };
}

const rateOf = (voted: number, reg: number | null): GenderRate => {
  const t = reg !== null && reg > 0 ? (voted / reg) * 100 : null;
  return {
    t,
    txt: reg !== null && reg > 0 ? pctOf(voted, reg) : null,
    voted,
    reg,
    k: t === null ? 0 : r2(clamp(t / 100, 0, 1)),
  };
};

export function genderModel(reg: Registered, voted: Counts): Gender {
  const all = voted.m + voted.f,
    d = all > 0 ? ((voted.m - voted.f) / all) * 100 : null,
    gap = d === null ? null : pctNum(Math.abs(d));
  return {
    m: all > 0 ? pctOf(voted.m, all) : null,
    f: all > 0 ? pctOf(voted.f, all) : null,
    km: all > 0 ? r2(voted.m / all) : null,
    gap,
    lead: d === null || gap === pctNum(0) ? null : d > 0 ? 'm' : 'f',
    rate: { m: rateOf(voted.m, reg.m), f: rateOf(voted.f, reg.f) },
  };
}
