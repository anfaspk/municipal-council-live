import type { Type } from '@angular/core';

export type InternalScreen = () => Promise<Type<unknown>>;

/**
 * Routes of the internal screens (internal result servers only; part of the internal build only).
 *
 * key   = route name: '' is https://<host>/internal, 'abc' is https://<host>/internal/abc
 *         (lower case letters, digits and -; the url is matched case-insensitively, see domain/internal-path.ts)
 * value = lazy import of the standalone root component of that screen
 *
 * Add a screen: create its component in this folder and add one line here. Nothing else is needed:
 * main.ts, angular.json and the IIS configuration already serve every /internal/<name> url.
 * See INTERNAL_HOSTING_MODE.md.
 */
export const INTERNAL_ROUTES: Readonly<Record<string, InternalScreen>> = {
  '': () => import('./internal-home.component').then((m) => m.InternalHomeComponent),
  review: () => import('./review/review.component').then((m) => m.ReviewComponent),
  statistics: () => import('./stats/stats.component').then((m) => m.StatsComponent),
};

/** The root component of a route, or null when INTERNAL_ROUTES has no such route (main.ts then shows 404.html). */
export function internalScreen(route: string): Promise<Type<unknown>> | null {
  const load = Object.prototype.hasOwnProperty.call(INTERNAL_ROUTES, route) ? INTERNAL_ROUTES[route] : undefined;
  return load ? load() : null;
}
