import {
  afterNextRender,
  computed,
  DestroyRef,
  Injector,
  effect,
  Injectable,
  InjectionToken,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { GEO } from '../../domain/geo/geo.data';
import { lang } from '../../domain/locale';
import { ServerClock } from '../clock/server-clock.service';
import { log } from '../log/log';
import { AUTO_SCREENS } from './auto-screens';
import { leaveFor } from './error-page';
import {
  isRegion,
  loadScreenPrefs,
  govOfWil,
  parseScreenBoot,
  screenSearch,
  wilIds,
  readReload,
  RELOAD_GUARD,
  Rotation,
  saveScreenPrefs,
  Screen,
  writeReload,
} from './screen-prefs';

export const SCREEN_FRAME = new InjectionToken<HTMLElement>('screen frame');

export type ScreenSwap = (apply: () => void, form: boolean) => void;
export const SCREEN_SWAP = new InjectionToken<ScreenSwap>('screen swap', {
  providedIn: 'root',
  factory: () => (apply) => apply(),
});

interface PlaceAt {
  region: string | null;
  wil: number | null;
  own?: Record<string, string>;
}

const OWN_PLACE: readonly Screen[] = ['winners', 'compare', 'voters', 'stats', 'interim'];

@Injectable({ providedIn: 'root' })
export class ScreenState {
  private readonly clock = inject(ServerClock);
  private readonly injector = inject(Injector);
  private readonly swap = inject(SCREEN_SWAP);
  private readonly autoScreens = inject(AUTO_SCREENS);
  private readonly govs = Object.keys(GEO.g);
  private readonly prefs = loadScreenPrefs(this.govs);
  private readonly boot = parseScreenBoot(location.search, this.govs, wilIds(GEO.wilPt));
  private readonly reload = readReload(Date.now());

  private readonly _screen = signal<Screen>(this.reload?.screen ?? this.boot.screen ?? 'dashboard');
  private readonly _built = signal(this._screen() === 'dashboard');
  private readonly _region = signal(this.boot.region ?? this.prefs.region);
  private readonly _rotation = signal<Rotation>(this.prefs.rotation);
  readonly screen = this._screen.asReadonly();
  private readonly _toward = signal<Screen | null>(null);
  readonly heading = computed(() => this._toward() ?? this._screen());
  readonly built = this._built.asReadonly();
  readonly region = this._region.asReadonly();
  readonly rotation = this._rotation.asReadonly();
  readonly bootRegion = this.boot.region ?? null;
  readonly bootPlace = !!this.boot.place && !this.reload?.screen;
  private bootWil = this.boot.wil ?? null;
  takeBootWil(): { wil: number; gov: string } | null {
    const w = this.bootWil,
      gov = w === null ? null : govOfWil(w, GEO.wilPt);
    this.bootWil = null;
    return w !== null && gov ? { wil: w, gov } : null;
  }

  private readonly _auto = signal<{ from: Screen; to: Screen; n: number } | null>(null);
  readonly auto = this._auto.asReadonly();
  autoGate: (go: () => void) => void = (go) => go();

  readonly menu = signal(false);

  private origin: Element | null = null;
  private wallShown = false;
  private readonly _chosen = signal(
    !!(this.reload?.screen ?? this.boot.screen) || this.boot.map !== undefined,
  );
  readonly chosen = this._chosen.asReadonly();
  private handoff: string | null = null;
  private autoMoves = 0;
  autoSaid = 0;
  handedOver = false;

  constructor() {
    if (this.reload?.screen) writeReload({ at: this.reload.at });
    let first = true;
    effect(() => {
      if (this.clock.phase() === 'loading') return;
      const atLoad = first;
      first = false;
      if (!this.autoScreens || !this.clock.counting() || this.wallShown) return;
      this.wallShown = true;
      if (atLoad && untracked(this._chosen)) return;
      untracked(() => this.autoShow('wall'));
    });
    const loaded = lang();
    let moved = false;
    const popped = signal(0),
      onPop = () => popped.update((n) => n + 1);
    addEventListener('popstate', onPop);
    inject(DestroyRef).onDestroy(() => removeEventListener('popstate', onPop));
    effect(() => {
      popped();
      const l = lang();
      moved ||= l !== loaded;
      const s = this._screen(),
        said = this._placeAt(),
        at = OWN_PLACE.includes(s) ? said : (said ?? null),
        r = at === null ? this._region() : at?.region,
        map = s === 'dashboard' ? this._mapAt() : undefined;
      if (r !== undefined)
        untracked(() =>
          this.address(
            screenSearch(
              location.search,
              s,
              r,
              s === 'draw' && !at ? undefined : (at?.wil ?? null),
              at?.own ?? {},
              moved ? l : undefined,
              map,
            ),
          ),
        );
    });
  }

  is(s: Screen): boolean {
    return this._screen() === s;
  }

  show(s: Screen): void {
    this._chosen.set(true);
    const was = this._screen();
    if (s === was) return;
    this.moves++;
    if (this.broken.has(s)) return this.recover(s);
    this.before = was;
    if (was === 'dashboard') this.origin = document.activeElement;
    this._toward.set(s);
    this.swap(() => {
      if (this._toward() === s) this._toward.set(null);
      this.apply(s);
    }, false);
  }

  private moves = 0;
  private before: Screen = 'dashboard';
  private readonly broken = new Set<Screen>();

  private apply(s: Screen): void {
    if (this._screen() === s) return;
    this._placeAt.set(undefined);
    this._screen.set(s);
    if (s !== 'dashboard') return;
    this._built.set(true);
    const o = this.origin as HTMLElement | null;
    this.origin = null;
    const restore = () => {
      const target =
        o?.isConnected && o !== document.body
          ? o
          : document.querySelector<HTMLElement>('.cc-dash button:not([disabled])');
      target?.focus({ preventScroll: true });
    };
    restore();
    afterNextRender(restore, { injector: this.injector });
  }

  private readonly _placeAt = signal<PlaceAt | undefined>(undefined);
  private say(s: Screen, at: PlaceAt): void {
    if (this.is(s)) this._placeAt.set(at);
  }
  winnersAddress(region: string | null, wil: number | null = null): void {
    this.say('winners', { region, wil });
  }
  countAddress(region: string, wil: number | null): void {
    this.say('wall', { region, wil });
  }
  drawAddress(wil: number | null): void {
    this.say('draw', { region: null, wil });
  }
  compareAddress(region: string | null, wil: number | null): void {
    this.say('compare', { region, wil });
  }
  votersAddress(region: string | null, wil: number | null, own: Record<string, string>): void {
    this.say('voters', { region, wil, own });
  }
  interimAddress(region: string | null, wil: number | null): void {
    this.say('interim', { region, wil });
  }
  statsAddress(own: Record<string, string>): void {
    this.say('stats', { region: null, wil: null, own });
  }
  private readonly _mapAt = signal<string | null | undefined>(this.boot.map);
  readonly mapAt = this._mapAt.asReadonly();
  private mapGone = false;
  private mapPin = this.boot.map ?? null;
  mapAddress(region: string | null | undefined): void {
    if (region === undefined) {
      this.mapGone = true;
      queueMicrotask(() => {
        if (this.mapGone) this._mapAt.set(undefined);
        this.mapGone = false;
      });
      return;
    }
    this.mapGone = false;
    if (this.is('dashboard')) this._mapAt.set(region);
  }
  takeMapPin(): string | null {
    const g = this.mapPin;
    this.mapPin = null;
    return g;
  }
  private address(search: string): void {
    if (search === location.search) return;
    history.replaceState(history.state, '', location.pathname + search + location.hash);
  }

  stand(s: Screen, first = false): void {
    this._toward.set(null);
    this._placeAt.set(undefined);
    this._screen.set(s);
    this._chosen.set(true);
    if (first || s === 'dashboard') this._built.set(!first);
  }

  leave(s: Screen): void {
    if (this._screen() === s) this.show('dashboard');
  }

  recover(s: Screen): void {
    if (!navigator.onLine) return this.recoverOnline(s);
    if (this.reloadOnce(s)) return;
    log.warn('screen chunk failed: ' + s);
    if (s === 'dashboard') leaveFor('50x', 'boot');
    else this.leave(s);
  }

  private recoverOnline(s: Screen): void {
    this.broken.add(s);
    if (this.is(s) && this.before !== s) this.show(this.before);
    const at = this.moves;
    addEventListener('online', () => this.moves === at && this.recover(s), { once: true });
  }

  reloadOnce(s: Screen): boolean {
    const last = readReload(Date.now());
    if (
      (last && Date.now() - last.at < RELOAD_GUARD) ||
      !writeReload({ screen: s, at: Date.now() })
    )
      return false;
    location.reload();
    return true;
  }

  showWinners(region: string): void {
    this.handoff = region;
    this.autoShow('winners');
  }

  openOn(s: 'wall' | 'winners', gov: string, wil: number | null): void {
    if (s === 'winners') this.handoff = gov;
    else this.setRegion(gov);
    this.bootWil = wil;
    this.show(s);
  }

  private autoShow(to: Screen): void {
    const at = this.moves - this.autoMoves;
    this.autoGate(() => {
      const from = this._screen();
      if (this.moves - this.autoMoves !== at) {
        if (to === 'winners') this.handoff = null;
        return;
      }
      if (
        from === to ||
        (to === 'wall' &&
          (from === 'winners' || from === 'draw' || from === 'compare' || from === 'voters'))
      )
        return;
      this.show(to);
      this.autoMoves++;
      if (this.broken.has(to)) return;
      this._chosen.set(false);
      this._auto.set({ from, to, n: (this._auto()?.n ?? 0) + 1 });
    });
  }
  takeHandoff(): string | null {
    const g = this.handoff;
    this.handoff = null;
    return g;
  }

  setRegion(r: string): void {
    if (!isRegion(r, this.govs)) return;
    this._chosen.set(true);
    if (r === this._region()) return;
    this._region.set(r);
    this.save();
  }
  visitRegion(r: string): void {
    if (isRegion(r, this.govs)) this._region.set(r);
  }
  setRotation(r: Rotation): void {
    if (r === this._rotation()) return;
    this._rotation.set(r);
    this.save();
  }
  private save(): void {
    saveScreenPrefs({ region: this._region(), rotation: this._rotation() });
  }
}
