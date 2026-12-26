import { bareGov, REGIONS } from '../../../domain/places/places';
import { name } from '../../../domain/format';

export interface CueGov {
  id: string;
  name: string;
}
export const cueGovs = (): readonly CueGov[] =>
  REGIONS.map((r) => ({ id: String(r.id), name: bareGov(name(r)) }));
