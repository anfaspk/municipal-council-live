/* Solid side walls of an extruded governorate. Pure, no Angular.

   The map raises a governorate by moving its top face up the screen (−y) by h, so its
   sides are the outline's edges swept upwards. Only the edges whose outward normal
   points down the screen (towards the viewer under the tilt) can be seen; each one is
   the quad a, b, b − h, a − h. The quads are painted far to near (by their base's y),
   so a nearer wall covers a farther one, and each is shaded by the way it faces, lit
   from the upper left. Quads next to each other in that order with the same shade
   share one path. This replaces a stack of offset copies of the shape, which read as
   separate slices once the map was large. */
import { insideRings, Pt } from '../../../domain/geo/shapes';

/** Number of shades, from facing the light (0) to facing away from it. */
export const WALL_SHADES = 6;
/** The shade follows the coast's direction over this distance (map units) each way, not
   each small edge's: a jagged coast would otherwise flip light and dark edge by edge. */
const SMOOTH = 7;
/** Rings smaller than this (map units²) are specks: no walls. */
const MIN_AREA = 0.5;
/** An edge must face down the screen at least this much to be drawn. */
const MIN_FACING = 0.02;

/** One path of walls: a shade and its quads' base edges as flat ax, ay, bx, by. */
export interface WallRun {
  shade: number;
  e: number[];
}

function signedArea(r: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!,
      b = r[(i + 1) % r.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/** A ring is a hole when one of its points lies inside an odd number of the other rings. */
function isHole(rs: readonly Pt[][], i: number): boolean {
  const p = rs[i]![0]!;
  let n = 0;
  rs.forEach((r, j) => {
    if (j !== i && insideRings(p[0], p[1], [r])) n++;
  });
  return n % 2 === 1;
}

export function wallRuns(rs: readonly Pt[][]): WallRun[] {
  const quads: { y: number; shade: number; e: [number, number, number, number] }[] = [];
  rs.forEach((r, i) => {
    const area = signedArea(r);
    if (r.length < 3 || Math.abs(area) < MIN_AREA) return;
    /* outward normal of edge (dx, dy): (dy, −dx) on a positive ring, flipped for a hole */
    const s = (area > 0 ? 1 : -1) * (isHole(rs, i) ? -1 : 1);
    const n = r.length,
      len: number[] = [],
      nx: number[] = [],
      ny: number[] = [];
    for (let k = 0; k < n; k++) {
      const a = r[k]!,
        b = r[(k + 1) % n]!,
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy);
      len.push(l);
      nx.push(l ? (s * dy) / l : 0);
      ny.push(l ? (-s * dx) / l : 0);
    }
    for (let k = 0; k < n; k++) {
      if (len[k]! < 1e-6 || ny[k]! <= MIN_FACING) continue;
      /* the normal averaged over the coast within SMOOTH each way, weighted by length */
      let sx = nx[k]! * len[k]!,
        sy = ny[k]! * len[k]!;
      for (const dir of [1, -1]) {
        let d = len[k]! / 2;
        for (let j = 1; j < n && d < SMOOTH; j++) {
          const m = (k + dir * j + n * j) % n,
            w = Math.min(len[m]!, SMOOTH - d);
          sx += nx[m]! * w;
          sy += ny[m]! * w;
          d += len[m]!;
        }
      }
      const sl = Math.hypot(sx, sy) || 1,
        lit = (sx / sl + 1) / 2;
      const shade = Math.min(WALL_SHADES - 1, Math.floor(lit * WALL_SHADES)),
        a = r[k]!,
        b = r[(k + 1) % n]!;
      quads.push({ y: Math.max(a[1], b[1]), shade, e: [a[0], a[1], b[0], b[1]] });
    }
  });
  quads.sort((p, q) => p.y - q.y);
  const runs: WallRun[] = [];
  for (const q of quads) {
    const last = runs[runs.length - 1];
    if (last && last.shade === q.shade) last.e.push(...q.e);
    else runs.push({ shade: q.shade, e: [...q.e] });
  }
  return runs;
}

/** The run's quads raised by h, as path data. */
export function wallPath(e: readonly number[], h: number): string {
  let d = '';
  for (let i = 0; i + 3 < e.length; i += 4) {
    const ax = e[i]!,
      ay = e[i + 1]!,
      bx = e[i + 2]!,
      by = e[i + 3]!;
    d +=
      'M' + ax + ' ' + ay + 'L' + bx + ' ' + by + 'L' + bx + ' ' + (by - h).toFixed(2) +
      'L' + ax + ' ' + (ay - h).toFixed(2) + 'Z';
  }
  return d;
}
