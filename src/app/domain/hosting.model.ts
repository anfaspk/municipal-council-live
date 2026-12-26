/**
 * Hosting mode of a build: which servers the build is made for.
 *
 * 'public'   the 8 public result servers (result-stg / result.elections.om). The default build.
 * 'internal' the internal result servers only (result-stg-int / result-int.elections.om, few users).
 *
 * One switch for everything that differs: the Angular configuration "internal" (angular.json) puts
 *   hosting.internal.ts        in place of hosting.ts         (the settings below), and
 *   ../internal-entry.internal.ts in place of ../internal-entry.ts (the internal screens below /internal).
 * See INTERNAL_HOSTING_MODE.md.
 */
export type HostingMode = 'public' | 'internal';

export type InternalPart = 'map-full';

export interface HostingSettings {
  readonly mode: HostingMode;
  /** true: every screen uses the large candidate photo (iml) first, the other fields only when iml is missing */
  readonly largePhotos: boolean;
  readonly autoScreens: boolean;
}
