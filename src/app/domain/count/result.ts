import { GEO } from '../geo/geo.data';
import { CGov, CWil, CWilRow } from './count';

export type CResult = 'ready' | 'conflict' | 'published';

const READY = ['initialresultready', 'l1headpublished', 'l2ecpublished', 'published'];
const norm = (s?: string | null): string => (s || '').toLowerCase().replace(/[\s_-]/g, '');

export const resultReady = (r: Pick<CWilRow, 'rS'>): boolean => READY.includes(norm(r.rS));

export const resultOf = (w: Pick<CWil, 'ready' | 'published' | 'conflict'>): CResult | null =>
  w.published ? 'published' : !w.ready ? null : w.conflict ? 'conflict' : 'ready';

export function govResult(
  g: CGov | null,
  known = g ? GEO.wilPt[g.id]?.length : undefined,
): CResult | null {
  if (!g || known === undefined || !g.wil.length || g.wil.length < known) return null;
  const steps = g.wil.map(resultOf);
  if (steps.some((s) => !s)) return null;
  return steps.every((s) => s === 'published') ? 'published' : 'ready';
}

export const hadTie = (w: Pick<CWil, 'conflict' | 'drawn'>): boolean => !!w.conflict || w.drawn;
