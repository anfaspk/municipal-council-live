import type { Screen } from './screen-prefs';

export type Form = 'stage' | 'flow';
export type Tier = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export type Display = 'browser' | 'standalone' | 'fullscreen';

export interface LayoutEnv {
  vw: number;
  vh: number;
  zoom: number;
  screen: Screen;
  forced: 'stage' | null;
  held?: Form | null;
  coarse: boolean;
  display: Display;
}

export interface Layout {
  form: Form;
  tier: Tier;
  scale: number;
  frameW: number;
  frameH: number | null;
  aspect: number;
  short: boolean;
  tight: boolean;
  tall: boolean;
  ultra: boolean;
  scroll: boolean;
}

export type Ready = ReadonlySet<Screen>;
export const FLOW_READY: Ready = new Set<Screen>([
  'dashboard',
  'tv',
  'wall',
  'draw',
  'winners',
  'compare',
  'voters',
  'stats',
  'interim',
]);

export const PHONE_W = 600;
export const PHONE_H = 500;
export function isPhone(vw: number, vh: number, keep = false): boolean {
  return vw < PHONE_W - (keep ? BAND_W : 0) || (vw > vh && vh < PHONE_H - (keep ? BAND_H : 0));
}

export type Skin = 'app';
export const APP_SKIN: ReadonlySet<Screen> = new Set<Screen>([
  'dashboard',
  'stats',
  'wall',
  'draw',
  'winners',
  'interim',
  'compare',
  'voters',
]);
export function skinOf(
  form: Form,
  screen: Screen | null,
  skinned: ReadonlySet<Screen> = APP_SKIN,
): Skin | null {
  if (form !== 'flow' || screen === 'tv') return null;
  return screen === null || skinned.has(screen) ? 'app' : null;
}
export const PHONE_ONLY: ReadonlySet<Screen> = new Set<Screen>(['stats', 'interim']);

export interface LayoutFlags {
  floor: boolean;
  ceiling: boolean;
}
export const LAYOUT_FLAGS: LayoutFlags = { floor: true, ceiling: true };

export const DESIGN_W = 1920;
export const DESIGN_H = 1080;
export const BAND_W = 48;
export const BAND_H = 32;

interface StageMin {
  floor: number;
  wide: readonly [number, number];
  tall: readonly [number, number];
}
const DASH: StageMin = { floor: 0.8, wide: [1440, 810], tall: [1000, 1420] };
const SCREEN: StageMin = { floor: 0.66, wide: [1536, 1080], tall: [1080, 1440] };
const TALL_WIDEST = 1.2;
export const stageMin = (s: Screen): StageMin => (s === 'dashboard' ? DASH : SCREEN);
const TALL_BELOW = 1.08;
const CEILING = 1.2;
const CEILING_BELOW = 3200;
const MAX_ASPECT = 32 / 9;
const ULTRA_ASPECT = 2.6;
const TIGHT_H = 880;

const STEPS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1.1, 1.2, 1.25, 1.33, 1.5, 1.7, 1.75, 2, 2.4, 2.5, 3, 4, 5,
];

export function zoomOf(outerWidth: number, innerWidth: number): number {
  if (!outerWidth || !innerWidth) return 1;
  const r = outerWidth / innerWidth;
  return STEPS.find((s) => Math.abs(r - s) / s < 0.012) ?? 1;
}

export function fullscreenOffered(enabled: boolean, display: Display, on: boolean): boolean {
  return enabled && (on || display !== 'standalone');
}

export function parseForm(search: string): 'stage' | null {
  let f: string | null;
  try {
    f = new URLSearchParams(search).get('form');
  } catch {
    return null;
  }
  return f === 'stage' ? f : null;
}

export function pointerKind(e: { pointerType: string }): 'touch' | 'pen' | 'mouse' {
  return e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse';
}

export type Fx = 'full' | 'lite';
export const LITE_BELOW = 900;
export function fxOf(form: Form, vw: number, coarse: boolean, saveData: boolean): Fx {
  return saveData || (form === 'flow' && coarse && vw < LITE_BELOW) ? 'lite' : 'full';
}

export function layoutOf(
  env: LayoutEnv,
  ready: Ready = FLOW_READY,
  prev?: Form,
  flags: LayoutFlags = LAYOUT_FLAGS,
): Layout {
  return formOf(env, ready, prev) === 'stage' ? stageOf(env, flags) : flowOf(env);
}

export function formOf(env: LayoutEnv, ready: Ready = FLOW_READY, prev?: Form): Form {
  if (!ready.has(env.screen)) return 'stage';
  return env.forced ?? env.held ?? (isPhone(env.vw, env.vh, prev === 'stage') ? 'flow' : 'stage');
}

function stageOf(env: LayoutEnv, flags: LayoutFlags): Layout {
  const dash = env.screen === 'dashboard',
    browser = env.display === 'browser',
    zoom = dash ? env.zoom : 1,
    vw = env.vw * zoom,
    vh = env.vh * zoom,
    base = Math.min(vw / DESIGN_W, vh / DESIGN_H),
    min = stageMin(env.screen),
    tall = flags.floor && !env.forced && env.vw / env.vh < TALL_BELOW,
    [w, h] = tall ? min.tall : min.wide,
    most = tall ? Math.max(CEILING * zoom, vw / (w * TALL_WIDEST)) : min.floor,
    low = Math.min(most, vw / w, vh / h),
    floor = flags.floor && !env.forced && base < low;
  let scale = base;
  if (dash && flags.ceiling && browser && env.vw < CEILING_BELOW)
    scale = Math.min(scale, CEILING * zoom);
  if (floor) scale = Math.max(scale, low);
  const minW = floor ? vw / low : DESIGN_W,
    minH = floor ? vh / low : DESIGN_H,
    height = Math.max(minH, env.vh / scale);
  let width = Math.max(minW, env.vw / scale);
  if (flags.ceiling && browser) width = Math.min(width, Math.max(minW, height * MAX_ASPECT));
  return {
    form: 'stage',
    tier: width >= 2400 ? 'xxl' : width >= 1920 ? 'xl' : 'lg',
    scale,
    frameW: width,
    frameH: height,
    aspect: env.vw / env.vh,
    short: height < DESIGN_H - 0.5,
    tight: height < TIGHT_H,
    tall,
    ultra: width / height >= ULTRA_ASPECT,
    scroll: width * scale > env.vw + 0.5 || height * scale > env.vh + 0.5,
  };
}

function flowOf(env: LayoutEnv): Layout {
  const tier: Tier = env.vw < 600 ? 'xs' : env.vw < 900 ? 'sm' : 'md';
  return {
    form: 'flow',
    tier,
    scale: 1,
    frameW: env.vw,
    frameH: env.screen === 'dashboard' || env.screen === 'stats' ? null : env.vh,
    aspect: env.vw / env.vh,
    short: false,
    tight: false,
    tall: false,
    ultra: false,
    scroll: false,
  };
}
