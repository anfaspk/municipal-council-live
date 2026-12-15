import type { Type } from '@angular/core';
import type { InternalPart } from './domain/hosting.model';
import internalAr from '../assets/i18n/internal-ar.json';
import internalEn from '../assets/i18n/internal-en.json';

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

export interface InternalLink {
  readonly path: string;
  readonly label: { readonly ar: string; readonly en: string };
}

export const REVIEW_LINK: InternalLink | null = {
  path: '/internal/review',
  label: { ar: internalAr['intReviewLink'], en: internalEn['intReviewLink'] },
};
