import { fmt } from '../../../domain/format';
import type { WCand, WWil } from '../../../domain/winners/winners';
import { matchWils, titled } from '../winners.model';
import type { WinnersLoad } from '../../../data/winners.store';
import { wf } from './wf-strings';
import { listSep } from '../../../domain/locale';

export const wilUrl = (base: string, gov: string, wil: number): string =>
  base + '?screen=winner&region=' + gov + '&wil=' + wil;

export function candShare(c: WCand, w: WWil): string {
  const wil = titled(w.name, wf('wnWilayat'));
  return c.votes === null
    ? wf('wfShareTextNo', { name: c.name, wil })
    : wf('wfShareText', { name: c.name, wil, n: fmt(c.votes) });
}
export const wilShare = (w: WWil): string =>
  wf('wfShareWilText', {
    wil: titled(w.name, wf('wnWilayat')),
    names: w.winners.map((c) => c.name).join(listSep()),
  });

export const placeKey = (pos: number): string =>
  pos === 1 || pos === 2 ? 'wfPlace' + pos : 'wnPos';

export function firstAnnounced(wils: readonly WWil[], had: number | null): number | null {
  const was = wils.find((w) => w.id === had);
  if (was?.published) return was.id;
  return (wils.find((w) => w.published) ?? was ?? wils[0])?.id ?? null;
}

export function nextSeek(
  ids: readonly string[],
  at: string,
  load: WinnersLoad,
  announced: boolean,
): { id: string; stop: boolean } | null {
  if (load === 'idle' || load === 'loading') return null;
  if (load === 'ready' && announced) return { id: at, stop: true };
  const next = load === 'ready' ? ids[ids.indexOf(at) + 1] : undefined;
  return next ? { id: next, stop: false } : { id: ids[0] ?? at, stop: true };
}

export const RESULT_FILTERS = ['all', 'done', 'not'] as const;
export type ResultFilter = (typeof RESULT_FILTERS)[number];
export function matchResults(wils: readonly WWil[], q: string, by: ResultFilter): WWil[] {
  const hits = matchWils(
    wils.map((w) => [w.name, ...w.winners.map((c) => c.name)].join(' ')),
    q,
  );
  return hits
    .map((i) => wils[i]!)
    .filter((w) => by === 'all' || (by === 'done' ? w.published : !w.published && !w.unread));
}
