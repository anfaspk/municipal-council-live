import {
  ApplicationRef,
  createComponent,
  DestroyRef,
  Directive,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  output,
  outputBinding,
  Type,
} from '@angular/core';
import { log } from '../../core/log/log';
import { loadInternalPart } from '../../internal-entry';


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

@Directive({ selector: 'div[ccMapFullSlot]' })
export class MapFullSlotDirective {
  readonly closed = output<void>();

  constructor() {
    if (!part) return;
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
}
