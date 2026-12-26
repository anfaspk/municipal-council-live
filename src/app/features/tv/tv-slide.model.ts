import { GovIndex } from '../../domain/stats/gov-index';
import { Gov, hourLabels, turnoutCurve } from '../../domain/stats/stats';
import { Band, band, National, turnout } from '../../domain/stats/turnout';
import {
  CountryMap,
  countryMap,
  Curve,
  curve,
  holdRegion,
  RegionShape,
  regionShape,
  TvBox,
  WilayatStat,
  wilayatStats,
} from './tv-geometry';
import { name, pad2 } from '../../domain/format';

export const NATIONAL = 'nat';
export const SPLIT_NATIONAL = 5.6,
  SPLIT_GOV = 4.6;

export interface Gender {
  votedM: number;
  votedF: number;
  turnoutM: number | null;
  turnoutF: number | null;
  shareM: number | null;
  shareF: number | null;
  widthM: string;
  widthF: string;
}
export interface Leader {
  id: string;
  rank: number;
  name: string;
  t: number;
  band: Band;
}

export interface Rises {
  seq: number;
  by: ReadonlyMap<number, number>;
}
export const NO_RISES: Rises = { seq: 0, by: new Map() };
const risesOf = (old: GovSlide, next: GovSlide): Rises => {
  const was = new Map(old.wilayat.map((w) => [w.id, w.rank]));
  return {
    seq: old.rises.seq + 1,
    by: new Map(
      next.wilayat
        .map((w): [number, number] => [w.id, (was.get(w.id) ?? w.rank) - w.rank])
        .filter(([, n]) => n > 0),
    ),
  };
};

interface SlideBase {
  uid: number;
  key: string;
  band: Band;
  split: number;
  count: string;
  done: boolean;
  turnout: number;
  voted: number;
  reg: number;
  gender: Gender;
  govCount: number;
  next: { name: string | null } | null;
}
export interface NationalSlide extends SlideBase {
  kind: 'nat';
  leaders: Leader[];
  map: CountryMap;
}
export interface GovSlide extends SlideBase {
  kind: 'gov';
  name: string;
  rank: number;
  delta: number;
  share: number;
  wilCount: number;
  curve: Curve;
  hours: string[];
  wilayat: WilayatStat[];
  region: RegionShape;
  rises: Rises;
}
export type TvSlide = NationalSlide | GovSlide;

export const slideKeys = (index: GovIndex<Gov>): string[] => [
  NATIONAL,
  ...index.ranked.map((g) => g.id),
];

export function genderOf(
  d: { regM: number; regF: number; votedM: number; votedF: number },
  regKnown = true,
): Gender {
  const { regM, regF, votedM, votedF } = d,
    both = votedM + votedF,
    shareM = both ? (votedM / both) * 100 : null,
    shareF = shareM === null ? null : 100 - shareM,
    by = (v: number, reg: number) => (regKnown ? (reg ? (v / reg) * 100 : 0) : null),
    width = (p: number | null) => (p === null ? '0%' : p.toFixed(1) + '%');
  return {
    votedM,
    votedF,
    turnoutM: by(votedM, regM),
    turnoutF: by(votedF, regF),
    shareM,
    shareF,
    widthM: width(shareM),
    widthF: width(shareF),
  };
}

let seq = 0;

export interface SlideBoxes {
  region?: TvBox;
  country?: TvBox;
}

export function buildSlide(
  keys: string[],
  k: number,
  index: GovIndex<Gov>,
  nat: National,
  done: boolean,
  boxes: SlideBoxes = {},
  shown?: TvSlide,
): TvSlide {
  const key = keys[k]!,
    nk = keys[(k + 1) % keys.length]!;
  const base = {
    uid: ++seq,
    key,
    done,
    govCount: index.list.length,
    count: pad2(k + 1) + ' / ' + pad2(keys.length),
    next: keys.length < 2 ? null : { name: nk === NATIONAL ? null : name(index.get(nk)) || null },
  };
  if (key === NATIONAL) {
    const t = nat.turnout;
    return {
      ...base,
      kind: 'nat',
      band: band(t),
      split: SPLIT_NATIONAL,
      turnout: t,
      voted: nat.voted,
      reg: nat.registered,
      gender: genderOf(nat, !nat.unread.includes('regM') && !nat.unread.includes('regF')),
      leaders: index.ranked.slice(0, 3).map((g) => {
        const tg = turnout(g);
        return { id: g.id, rank: index.rankOf(g.id), name: name(g), t: tg, band: band(tg) };
      }),
      map: countryMap(index.ranked, boxes.country),
    };
  }
  const g = index.get(key)!,
    t = turnout(g),
    cv = turnoutCurve(g.hours, g.reg),
    wilayat = wilayatStats(g);
  return {
    ...base,
    kind: 'gov',
    band: band(t),
    split: SPLIT_GOV,
    turnout: t,
    voted: g.voted,
    reg: g.reg,
    gender: genderOf(g, !g.sexUnread),
    name: name(g),
    rank: index.rankOf(key),
    delta: t - nat.turnout,
    share: nat.voted ? (g.voted / nat.voted) * 100 : 0,
    wilCount: g.wil.length,
    curve: curve(cv.vals, t),
    hours: hourLabels(cv.from, cv.to, 3),
    wilayat,
    region:
      (shown?.kind === 'gov' && shown.key === key
        ? holdRegion(shown.region, wilayat, boxes.region)
        : null) ?? regionShape(key, wilayat, boxes.region),
    rises: NO_RISES,
  };
}

export function refreshSlide(old: TvSlide, next: TvSlide): TvSlide {
  if (old.kind === 'nat' && next.kind === 'nat') {
    const regions = new Map(next.map.regions.map((r) => [r.id, r])),
      labels = new Map(next.map.labels.map((l) => [l.id, l]));
    return {
      ...next,
      uid: old.uid,
      map: {
        ...next.map,
        id: old.map.id,
        regions: old.map.regions.map((o) => ({ ...(regions.get(o.id) ?? o), k: o.k })),
        labels: old.map.labels.map((o) => {
          const n = labels.get(o.id) ?? o;
          return { ...o, t: n.t, name: n.name, wilCount: n.wilCount };
        }),
      },
    };
  }
  if (old.kind === 'gov' && next.kind === 'gov') {
    const cols = next.region.columns,
      oldCols = old.region.columns;
    return {
      ...next,
      uid: old.uid,
      rises: risesOf(old, next),
      curve: { ...next.curve, id: old.curve.id },
      region: {
        ...next.region,
        id: old.region.id,
        columns: cols && oldCols ? { ...cols, id: oldCols.id } : cols,
      },
    };
  }
  return { ...next, uid: old.uid };
}
