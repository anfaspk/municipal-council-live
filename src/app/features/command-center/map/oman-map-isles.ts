import { GEO } from '../../../domain/geo/geo.data';
import { insideRings, pathRings, Pt } from '../../../domain/geo/shapes';

export const RAISED_ISLES: Readonly<Record<string, readonly Pt[]>> = {
  '3': [[328, 100]],
  '11': [[520, 497]],
};

export interface MapParts {
  top: string;
  isles: string;
  rs: Pt[][];
}

function area(r: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!,
      b = r[(i + 1) % r.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s / 2);
}

export function mapParts(id: string, d: string): MapParts {
  const texts = d
    .split('M')
    .filter(Boolean)
    .map((s) => 'M' + s);
  const rings = pathRings(d);
  let main = 0;
  rings.forEach((r, i) => {
    if (area(r) > area(rings[main]!)) main = i;
  });
  const up = rings.map(
    (r, i) => i === main || (RAISED_ISLES[id] ?? []).some((p) => insideRings(p[0], p[1], [r])),
  );
  const within = (r: Pt[], q: Pt[]): boolean => r.every((p) => insideRings(p[0], p[1], [q]));
  rings.forEach((r, i) => {
    if (!up[i] && r.length && rings.some((q, j) => up[j] && j !== i && within(r, q))) up[i] = true;
  });
  return {
    top: texts.filter((_, i) => up[i]).join(''),
    isles: texts.filter((_, i) => !up[i]).join(''),
    rs: rings.filter((_, i) => up[i]),
  };
}

const parts: Record<string, MapParts> = {};
export const partsOf = (id: string): MapParts => (parts[id] ??= mapParts(id, GEO.g[id]?.d ?? ''));
