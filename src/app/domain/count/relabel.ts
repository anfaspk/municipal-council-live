import { shownWil } from '../places/places';
import { keptList } from '../same';
import { CGov, CWil } from './count';

export function relabelWil(w: CWil): CWil {
  const n = shownWil(w.id, w.ar);
  return n === w.n ? w : { ...w, n };
}

export function relabelCount(govs: readonly CGov[]): CGov[] {
  return keptList(
    govs.map((g) => {
      const wil = keptList(g.wil.map(relabelWil), g.wil);
      return wil === g.wil ? g : { ...g, wil };
    }),
    govs,
  );
}
