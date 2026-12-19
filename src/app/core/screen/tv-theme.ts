import { Injectable, signal } from '@angular/core';

export type TvLook = 'night' | 'daylight';
export const TV_THEME_KEY = 'majlis.tvtheme';
export const WINNERS_THEME_KEY = 'majlis.winnerstheme';

export function parseTvTheme(raw: string | null | undefined): TvLook {
  return raw === 'daylight' ? 'daylight' : 'night';
}

function load(key: string): TvLook {
  try {
    return parseTvTheme(localStorage.getItem(key));
  } catch {
    return 'night';
  }
}

abstract class OwnTheme {
  private readonly _look: ReturnType<typeof signal<TvLook>>;
  readonly look: () => TvLook;

  constructor(private readonly key: string) {
    this._look = signal<TvLook>(load(key));
    this.look = this._look.asReadonly();
  }

  toggle(): void {
    const next = this._look() === 'night' ? 'daylight' : 'night';
    this._look.set(next);
    try {
      localStorage.setItem(this.key, next);
    } catch {
    }
  }
}

@Injectable({ providedIn: 'root' })
export class TvTheme extends OwnTheme {
  constructor() {
    super(TV_THEME_KEY);
  }
}

@Injectable({ providedIn: 'root' })
export class WinnersTheme extends OwnTheme {
  constructor() {
    super(WINNERS_THEME_KEY);
  }
}
