import type { HostingSettings } from './hosting.model';

/**
 * Hosting settings of the default build: the 8 public result servers.
 *
 * Keep these values. A build for the internal result servers uses hosting.internal.ts instead
 * (Angular configuration "internal"; the internal build scripts Build-*InternalPackage.ps1 build with it).
 * See INTERNAL_HOSTING_MODE.md.
 */
export const HOSTING: HostingSettings = {
  mode: 'public',
  largePhotos: false,
  autoScreens: true,
};
