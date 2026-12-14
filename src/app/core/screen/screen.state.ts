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

@Injectable({ providedIn: 'root' })
export class ScreenState {
  private readonly clock = inject(ServerClock);
  private readonly injector = inject(Injector);
  private readonly swap = inject(SCREEN_SWAP);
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

  private origin: Element | null = null;
  private wallShown = false;
  private readonly _chosen = signal(
    !!(this.reload?.screen ?? this.boot.screen) || this.boot.map !== undefined,
  );
  readonly chosen = this._chosen.asReadonly();
  private handoff: string | null = null;

  constructor() {
    if (this.reload?.screen) writeReload({ at: this.reload.at });
    let first = true;
    effect(() => {
      if (this.clock.phase() === 'loading') return;
      const atLoad = first;
      first = false;
      if (!this.clock.counting() || this.wallShown) return;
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
        at = s === 'compare' ? this._cmpAt() : s === 'voters' ? this._vcAt() : null,
        r = s === 'winners' ? this._winRegion() : at !== null ? at?.region : this._region(),
        map = s === 'dashboard' ? this._mapAt() : undefined;
      if (r !== undefined)
        untracked(() =>
          this.address(
            screenSearch(
              location.search,
              s,
              r,
              at?.wil ?? null,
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
    if (was === 'dashboard') this.origin = document.activeElement;
    this._toward.set(s);
    this.swap(() => {
      if (this._toward() === s) this._toward.set(null);
      this.apply(s);
    }, false);
  }

  private apply(s: Screen): void {
    if (this._screen() === s) return;
    if (this._screen() === 'winners') this._winRegion.set(undefined);
    if (this._screen() === 'compare') this._cmpAt.set(undefined);
    if (this._screen() === 'voters') this._vcAt.set(undefined);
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

  private readonly _winRegion = signal<string | null | undefined>(undefined);
  winnersAddress(region: string | null): void {
    if (this.is('winners')) this._winRegion.set(region);
  }
  private readonly _cmpAt = signal<PlaceAt | undefined>(undefined);
  compareAddress(region: string | null, wil: number | null): void {
    if (this.is('compare')) this._cmpAt.set({ region, wil });
  }
  private readonly _vcAt = signal<PlaceAt | undefined>(undefined);
  votersAddress(region: string | null, wil: number | null, own: Record<string, string>): void {
    if (this.is('voters')) this._vcAt.set({ region, wil, own });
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

  leave(s: Screen): void {
    if (this._screen() === s) this.show('dashboard');
  }

  recover(s: Screen): void {
    if (this.reloadOnce(s)) return;
    log.warn('screen chunk failed: ' + s);
    if (s === 'dashboard') leaveFor('50x', 'boot');
    else this.leave(s);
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
    this.autoGate(() => {
      const from = this._screen();
      if (
        from === to ||
        (to === 'wall' &&
          (from === 'winners' || from === 'draw' || from === 'compare' || from === 'voters'))
      )
        return;
      this.show(to);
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
  setRotation(r: Rotation): void {
    if (r === this._rotation()) return;
    this._rotation.set(r);
    this.save();
  }
  private save(): void {
    saveScreenPrefs({ region: this._region(), rotation: this._rotation() });
  }
}
