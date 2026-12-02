import { Age } from '../../../../domain/stats/age';
import { Hour } from '../../../../domain/stats/stats';
import { turnout } from '../../../../domain/stats/turnout';
import { BandStrip, bandStripModel, StripPlace } from '../charts/band-strip.model';
import { AgeBars, ageBarsModel } from '../parts/age.model';
import { hourLabel } from '../parts/rhythm.model';

export interface GlanceRow {
  id: number;
  name: string;
  reg: number;
  voted: number;
}
export interface Glance {
  strip: BandStrip<number>;
  peak: { h: string; v: number } | null;
}

const stripOf = (rows: readonly GlanceRow[]): BandStrip<number> =>
  bandStripModel(
    rows
      .filter((r) => r.reg > 0)
      .map((r): StripPlace<number> => ({ id: r.id, name: r.name, t: turnout(r) })),
    1,
  );

export function glanceModel(rows: readonly GlanceRow[], hours: readonly Hour[]): Glance {
  let peak: Hour | null = null;
  for (const h of hours) if (h.v > 0 && (!peak || h.v > peak.v)) peak = h;
  return {
    strip: stripOf(rows),
    peak: peak ? { h: hourLabel(peak.h), v: peak.v } : null,
  };
}

export interface Facts {
  top: StripPlace<number> | null;
  low: StripPlace<number> | null;
  age: AgeBars['top'];
}

export function factsModel(rows: readonly GlanceRow[], ages: Age | null): Facts {
  const { best, worst } = stripOf(rows),
    top = best[0] && best[0].t > 0 ? best[0] : null;
  return { top, low: (top && worst[0]) ?? null, age: ageBarsModel(ages).top };
}
