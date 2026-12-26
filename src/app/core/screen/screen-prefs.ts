import type { Lang } from '../../domain/locale';

export type Screen =
  'dashboard' | 'tv' | 'wall' | 'winners' | 'draw' | 'compare' | 'voters' | 'stats' | 'interim';
export type Rotation = 'auto' | 'pinned';
export const NAT = 'nat';
export const SCREEN_KEY = 'majlis.screen';

export interface ScreenPrefs {
  region: string;
  rotation: Rotation;
}
export interface ScreenBoot {
  screen?: Screen;
  region?: string;
  wil?: number;
  place?: true;
  map?: string | null;
}
export const SCREEN_DEFAULTS: ScreenPrefs = { region: NAT, rotation: 'auto' };

const BOOT_SCREENS: readonly string[] = [
  'tv',
  'wall',
  'winners',
  'draw',
  'compare',
  'voters',
  'stats',
  'interim',
];
const URL_NAMES: Record<Exclude<Screen, 'dashboard'>, string> = {
  tv: 'statistics',
  wall: 'counting',
  winners: 'winner',
  draw: 'draw',
  compare: 'compare',
  voters: 'voters',
  stats: 'stats',
  interim: 'interim',
};
const ALL = 'all';
const MAP = 'map';
function screenOfName(v: string | null): Screen | null {
  if (v === null) return null;
  const s = (Object.keys(URL_NAMES) as (keyof typeof URL_NAMES)[]).find((k) => URL_NAMES[k] === v);
  return s ?? (BOOT_SCREENS.includes(v) ? (v as Screen) : null);
}
const WIL_SCREENS: readonly string[] = ['wall', 'winners', 'compare', 'voters', 'interim'];
const WIL_KEPT: readonly Screen[] = ['wall', 'winners', 'compare', 'voters', 'interim'];
const VOTER_KEYS: readonly string[] = ['vil', 'g', 'by', 'show', 'sort', 'h', 'lit', 'hm', 'st'];

export function isRegion(v: unknown, govs: readonly string[]): v is string {
  return typeof v === 'string' && (v === NAT || govs.includes(v));
}

export function parseScreenPrefs(raw: string | null, govs: readonly string[]): ScreenPrefs {
  let p: unknown;
  try {
    p = JSON.parse(raw || '{}');
  } catch {
    return { ...SCREEN_DEFAULTS };
  }
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const region = Object.hasOwn(o, 'region') ? o['region'] : undefined,
    rotation = Object.hasOwn(o, 'rotation') ? o['rotation'] : undefined;
  return {
    region: isRegion(region, govs) ? region : NAT,
    rotation: rotation === 'pinned' ? 'pinned' : 'auto',
  };
}

export function parseScreenBoot(
  search: string,
  govs: readonly string[],
  wils: readonly number[] = [],
): ScreenBoot {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return {};
  }
  const out: ScreenBoot = {},
    screen = q.get('screen'),
    region = q.get('region');
  if (screen === MAP) {
    out.map = isRegion(region, govs) && region !== NAT ? region : null;
    return out;
  }
  const named = screenOfName(screen);
  if (named) out.screen = named;
  const gov = q.get('gov');
  if (screen === null && gov !== null && govs.includes(gov)) out.place = true;
  if (region === ALL) out.region = NAT;
  else if (isRegion(region, govs)) out.region = region;
  const wil = q.get('wil');
  if (
    out.screen &&
    WIL_SCREENS.includes(out.screen) &&
    wil &&
    /^[1-9]\d{0,3}$/.test(wil) &&
    wils.includes(+wil)
  )
    out.wil = +wil;
  return out;
}

export function screenSearch(
  search: string,
  screen: Screen,
  region: string | null,
  wil?: number | null,
  own: Readonly<Record<string, string>> = {},
  lang?: Lang,
  map?: string | null,
): string {
  const mapOn = screen === 'dashboard' && map !== undefined;
  if (mapOn) region = map;
  const q = new URLSearchParams(search),
    name = mapOn ? MAP : screen === 'dashboard' ? undefined : URL_NAMES[screen],
    bare =
      screen === 'draw' ||
      screen === 'stats' ||
      (screen === 'interim' && (!region || region === NAT)),
    detail = !name && q.has('gov');
  q.delete('screen');
  q.delete('region');
  for (const k of VOTER_KEYS) if (!(detail && k === 'vil')) q.delete(k);
  if (!name && !detail) q.delete('wil');
  if (screen === 'stats') q.delete('gov');
  if (name) {
    if (screen !== 'draw' || wil !== undefined) q.delete('wil');
    if (screen !== 'stats' || !own['gov']) q.set('screen', name);
    if (!bare) q.set('region', region && region !== NAT ? region : ALL);
    if ((WIL_KEPT.includes(screen) || screen === 'draw') && wil != null) q.set('wil', String(wil));
    if (screen === 'voters' || screen === 'stats')
      for (const [k, v] of Object.entries(own)) q.set(k, v);
  }
  if (lang === 'ar') q.delete('lang');
  else if (lang) q.set('lang', lang);
  const out = q.toString();
  return out ? '?' + out : '';
}

export const wilIds = (wilPt: Record<string, readonly { i: number }[]>): number[] =>
  Object.values(wilPt).flatMap((l) => l.map((p) => p.i));
export function govOfWil(
  id: number,
  wilPt: Record<string, readonly { i: number }[]>,
): string | null {
  for (const [g, l] of Object.entries(wilPt)) if (l.some((p) => p.i === id)) return g;
  return null;
}

export function loadScreenPrefs(govs: readonly string[]): ScreenPrefs {
  try {
    return parseScreenPrefs(localStorage.getItem(SCREEN_KEY), govs);
  } catch {
    return { ...SCREEN_DEFAULTS };
  }
}
export function saveScreenPrefs(p: ScreenPrefs): void {
  try {
    localStorage.setItem(SCREEN_KEY, JSON.stringify(p));
  } catch {
  }
}

export const RELOAD_KEY = 'majlis.reload';
export const RELOAD_FRESH = 60 * 1000;
export const RELOAD_GUARD = 60 * 1000;
export interface ReloadMark {
  screen?: Screen;
  at: number;
}
export function parseReload(raw: string | null, now: number): ReloadMark | null {
  let p: unknown;
  try {
    p = JSON.parse(raw || 'null');
  } catch {
    return null;
  }
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>,
    at = Object.hasOwn(o, 'at') ? o['at'] : undefined,
    screen = Object.hasOwn(o, 'screen') ? o['screen'] : undefined;
  if (typeof at !== 'number' || !Number.isFinite(at) || Math.abs(now - at) > RELOAD_FRESH)
    return null;
  return typeof screen === 'string' && BOOT_SCREENS.includes(screen)
    ? { screen: screen as Screen, at }
    : { at };
}
export function readReload(now: number): ReloadMark | null {
  try {
    return parseReload(sessionStorage.getItem(RELOAD_KEY), now);
  } catch {
    return null;
  }
}
export function writeReload(m: ReloadMark): boolean {
  try {
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}

export function drawBootWil(search: string): number | null {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return null;
  }
  const v = q.get('wil');
  if (q.get('screen') !== 'draw' || v === null || !/^\d{1,4}$/.test(v)) return null;
  const n = +v;
  return n >= 1 ? n : null;
}
