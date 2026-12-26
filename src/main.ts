import './app/core/i18n/lang-boot';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { API_BASE } from './app/core/api/api-base';
import { type Display, formOf, parseForm } from './app/core/screen/layout.model';
import { log } from './app/core/log/log';
import { isAcceptPath } from './app/domain/conflict/accept-path';
import { isAppPath, leaveFor } from './app/core/screen/error-page';
import { loadKit } from './app/kit-entry';
import { openGate } from './app/features/lock/gate';
import { internalRoute } from './app/domain/internal-path';
import { loadInternal } from './app/internal-entry';

async function root() {
  if (!(await openGate()))
    return (await import('./app/features/lock/lock.component')).LockComponent;
  if (loadKit && new URLSearchParams(location.search).has('kit')) return loadKit();
  if (isAcceptPath(location.pathname))
    return (await import('./app/features/accept/accept.component')).AcceptComponent;
  if (loadInternal) {
    const route = internalRoute(location.pathname);
    if (route !== null) return loadInternal(route);
  }
  return isAppPath(location.pathname, new URL(document.baseURI).pathname) ? App : null;
}

try {
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = new URL(API_BASE).origin;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
} catch {
}

const tv = () => import('./app/features/tv/flow/tv-flow.component'),
  count = () => import('./app/features/count-wall/flow/count-phone.component'),
  winners = () => import('./app/features/winners/flow/winners-phone.component');
const PHONE_SHELLS = new Map<string, () => Promise<unknown>>([
  ['stats', () => import('./app/features/command-center/stats/stats-shell.component')],
  ['statistics', tv],
  ['tv', tv],
  ['counting', count],
  ['wall', count],
  ['winner', winners],
  ['winners', winners],
  ['draw', () => import('./app/features/count-wall/draw/flow/draw-flow.component')],
  ['compare', () => import('./app/features/compare/phone/compare-phone.component')],
  ['voters', () => import('./app/features/voters/phone/voters-phone.component')],
  ['interim', () => import('./app/features/interim/interim-phone.component')],
]);
function shellAhead(): void {
  const mq = (q: string) => matchMedia(q).matches,
    display: Display = mq('(display-mode: fullscreen)')
      ? 'fullscreen'
      : mq('(display-mode: standalone)')
        ? 'standalone'
        : 'browser';
  const form = formOf({
    vw: innerWidth,
    vh: innerHeight,
    zoom: 1,
    screen: 'dashboard',
    forced: parseForm(location.search),
    coarse: mq('(pointer: coarse)'),
    display,
  });
  const q = new URLSearchParams(location.search),
    name = q.get('screen') ?? (q.has('gov') ? 'stats' : ''),
    load =
      form === 'flow'
        ? (PHONE_SHELLS.get(name) ??
          (() => import('./app/features/command-center/phone/phone-shell.component')))
        : () => import('./app/features/command-center/command-center.component');
  void load().catch(() => undefined);
}

root()
  .then((r) => {
    if (!r) return leaveFor('404');
    if (r === App) shellAhead();
    return bootstrapApplication(r, appConfig).then(() => undefined);
  })
  .catch((err) => {
    log.error('bootstrap failed', err);
    leaveFor('50x', 'boot');
  });
