import type { Layout } from '../../core/screen/layout.model';
import { COUNTRY_STAGE } from './tv-country-geometry';
import type { TvBox } from './tv-geometry-primitives';
import { REGION_STAGE } from './tv-region-frame';
import type { SlideBoxes } from './tv-slide.model';

const SIDES = 136,
  GOV_REST = 900,
  NAT_REST = 560,
  CARDS = 420;
const between = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const across = (box: TvBox): TvBox =>
  box.keep ? { ...box, keep: { ...box.keep, x: box.w - box.keep.x - box.keep.w } } : box;

export function stageBoxes(l: Pick<Layout, 'tall' | 'frameW' | 'frameH'>, ltr = false): SlideBoxes {
  if (!l.tall || l.frameH === null) return ltr ? { region: across(REGION_STAGE) } : {};
  const w = l.frameW - SIDES,
    region: TvBox = {
      w,
      h: between(l.frameH - GOV_REST, 520, w),
      text: 13.5,
      hit: 0,
      bleed: 0,
      keep: { x: 0, y: 0, w: 150, h: 200 },
    };
  return {
    region: ltr ? across(region) : region,
    country: { ...COUNTRY_STAGE, w: w - CARDS, h: l.frameH - NAT_REST, text: 12.5 },
  };
}
