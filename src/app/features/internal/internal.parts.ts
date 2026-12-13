import type { Type } from '@angular/core';
import type { InternalPart } from '../../domain/hosting.model';

export const INTERNAL_PARTS: Readonly<Record<InternalPart, () => Promise<Type<unknown>>>> = {
  'map-full': () => import('./map-full/map-full.component').then((m) => m.MapFullComponent),
};

export function internalPart(part: InternalPart): Promise<Type<unknown>> {
  return INTERNAL_PARTS[part]();
}
