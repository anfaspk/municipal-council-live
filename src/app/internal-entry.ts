import type { Type } from '@angular/core';
import type { InternalPart } from './domain/hosting.model';

/**
 * Public build: no internal screens. /internal/... is not an application path, so main.ts sends it to 404.html,
 * exactly like any other unknown path. No code of src/app/features/internal is in this build.
 * The Angular configuration "internal" puts internal-entry.internal.ts in place of this file.
 * See INTERNAL_HOSTING_MODE.md.
 */
export const loadInternal: ((route: string) => Promise<Type<unknown> | null>) | null = null;

export const loadInternalPart: ((part: InternalPart) => Promise<Type<unknown>>) | null = null;

export const REVIEW_LINK: InternalLink | null = null;

export interface InternalLink {
  readonly path: string;
  readonly label: { readonly ar: string; readonly en: string };
}
