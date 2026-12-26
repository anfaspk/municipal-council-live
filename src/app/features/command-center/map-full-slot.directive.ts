import {
  ApplicationRef,
  createComponent,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  output,
  outputBinding,
  Type,
  untracked,
} from '@angular/core';
import { log } from '../../core/log/log';
import { ScreenState } from '../../core/screen/screen.state';
import { TurnoutStore } from '../../data/turnout.store';
import { loadInternalPart } from '../../internal-entry';
import { CommandCenterState } from './command-center.state';


export const MAP_FULL = loadInternalPart !== null;

let part: Type<unknown> | undefined;
let loading: Promise<boolean> | undefined;

export function mapFullReady(): Promise<boolean> {
  if (part) return Promise.resolve(true);
  if (!loadInternalPart) return Promise.resolve(false);
  return (loading ??= loadInternalPart('map-full').then(
    (c) => {
      part = c;
      return true;
    },
    (err: unknown) => {
      loading = undefined;
      log.warn('full-screen map: its chunk did not load', err);
      return false;
    },
  ));
}

export function mapAtBoot(screen: ScreenState, open: () => void): void {
  if (screen.mapAt() === undefined) return;
  void mapFullReady().then((ok) =>
    ok && screen.is('dashboard') ? open() : screen.mapAddress(undefined),
  );
}

@Directive({ selector: 'div[ccMapFullSlot]' })
export class MapFullSlotDirective {
  readonly closed = output<void>();

  constructor() {
    if (!part) return;
    this.address();
    const app = inject(ApplicationRef);
    const ref = createComponent(part, {
      hostElement: inject(ElementRef<HTMLElement>).nativeElement,
      environmentInjector: inject(EnvironmentInjector),
      elementInjector: inject(Injector),
      bindings: [outputBinding('closed', () => this.closed.emit())],
    });
    app.attachView(ref.hostView);
    inject(DestroyRef).onDestroy(() => ref.destroy());
  }

  private address(): void {
    const screen = inject(ScreenState),
      state = inject(CommandCenterState),
      stats = inject(TurnoutStore);
    let pin = screen.takeMapPin();
    effect(() => {
      const p = state.pinned();
      untracked(() => screen.mapAddress(p));
    });
    effect(() => {
      if (pin === null || !stats.gov(pin)) return;
      const g = pin;
      pin = null;
      untracked(() => state.open(g));
    });
    inject(DestroyRef).onDestroy(() => screen.mapAddress(undefined));
  }
}
