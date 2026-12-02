export type PlaceSort = 'order' | 'share';

export const voteShare = (voted: number, total: number): number =>
  total > 0 ? (voted / total) * 100 : 0;

export function placeList<T extends { voted: number }>(
  places: readonly T[],
  sort: PlaceSort,
  order: (p: T) => number,
): (T & { rank: number })[] {
  return places
    .slice()
    .sort((a, b) => (sort === 'share' ? b.voted - a.voted : 0) || order(a) - order(b))
    .map((p, i) => ({ ...p, rank: i + 1 }));
}
