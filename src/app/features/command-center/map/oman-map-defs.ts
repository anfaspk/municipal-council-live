import { GEO } from '../../../domain/geo/geo.data';
import { html, Markup } from '../../../shared/ui/markup';
import { partsOf } from './oman-map-isles';

export function mapDefs(id: string): Markup {
  return html`${Object.keys(GEO.g).map(
    (k) =>
      html`<path id="${id}-${k}" d="${partsOf(k).top}" pathLength="1"/><clipPath id="${id}-c-${k}"><use href="#${id}-${k}"/></clipPath>`,
  )}<path id="${id}-ol" d="${GEO.outline}"/><clipPath id="${id}-clip"><use href="#${id}-ol"/></clipPath><filter id="${id}-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter><filter id="${id}-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter><pattern id="${id}-grid" width="12" height="12" patternUnits="userSpaceOnUse"><circle class="om-dot" cx="1" cy="1" r=".8"/></pattern>`;
}
