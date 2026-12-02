import { HOSTING } from './hosting';

/**
 * Candidate photo size of the whole application.
 *
 * false (public build): every screen uses its usual photo field.
 * true (internal build, result-stg-int / result-int only, few users): every screen uses the
 *   large photo (iml) first, and the other fields only when iml is missing.
 *
 * The value comes from the hosting settings of the build (hosting.ts / hosting.internal.ts):
 * the Angular configuration "internal" switches it, the source is never edited for a build.
 * See INTERNAL_HOSTING_MODE.md.
 */
export const LARGE_PHOTOS: boolean = HOSTING.largePhotos;
