import type { Type } from '@angular/core';
import type { InternalPart } from './domain/hosting.model';

/**
 * Internal build (Angular configuration "internal"): the root component of an internal route, or null for a
 * route that is not in INTERNAL_ROUTES (main.ts then sends the user to 404.html). The route table is loaded
 * only when an /internal url is opened, so the other screens do not download it.
 * See INTERNAL_HOSTING_MODE.md.
 */
export const loadInternal: ((route: string) => Promise<Type<unknown> | null>) | null = (route) =>
  import('./features/internal/internal.routes').then((m) => m.internalScreen(route));

export const loadInternalPart: ((part: InternalPart) => Promise<Type<unknown>>) | null = (part) =>
  import('./features/internal/internal.parts').then((m) => m.internalPart(part));
