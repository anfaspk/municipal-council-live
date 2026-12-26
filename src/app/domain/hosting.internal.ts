import type { HostingSettings } from './hosting.model';

/**
 * Hosting settings of the internal build: the internal result servers only (result-stg-int / result-int).
 *
 * Used in place of hosting.ts by the Angular configuration "internal" (angular.json):
 *   ng serve --configuration internal               (npm run start:internal)
 *   ng build --configuration production,internal    (npm run build:internal; the internal build scripts)
 * See INTERNAL_HOSTING_MODE.md.
 */
export const HOSTING: HostingSettings = {
  mode: 'internal',
  largePhotos: true,
  autoScreens: false,
};
