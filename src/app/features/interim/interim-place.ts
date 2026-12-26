import { inject, Injectable, signal } from '@angular/core';
import { NAT } from '../../core/screen/screen-prefs';
import { ScreenState } from '../../core/screen/screen.state';

@Injectable({ providedIn: 'root' })
export class InterimPlace {
  private readonly screen = inject(ScreenState);
  readonly gov = signal<string | null>(null);
  readonly wil = signal<number | null>(null);

  constructor() {
    const link = this.screen.takeBootWil(),
      region = link?.gov ?? this.screen.bootRegion;
    if (region && region !== NAT) this.gov.set(region);
    if (link) this.wil.set(link.wil);
  }
}
