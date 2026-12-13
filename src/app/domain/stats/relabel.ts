import { shownWil } from '../places/places';
import { keptList } from '../same';
import { Gov, WilRow } from './stats';

export function relabelRow(w: WilRow): WilRow {
  const name = shownWil(w.id, w.ar);
  return name === w.name ? w : { ...w, name };
}

export function relabelRows(rows: readonly WilRow[]): WilRow[] {
  return keptList(rows.map(relabelRow), rows);
}

export function relabelGov(g: Gov): Gov {
  const wils = relabelRows(g.wils);
  return wils === g.wils ? g : { ...g, wils, wil: wils.map((w) => w.name) };
}

export function relabelGovs(govs: readonly Gov[]): Gov[] {
  return keptList(govs.map(relabelGov), govs);
}
