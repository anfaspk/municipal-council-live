import { Injectable, signal } from '@angular/core';

export type TvLook = 'night' | 'daylight';
export const TV_THEME_KEY = 'majlis.tvtheme';

export function parseTvTheme(raw: string | null | undefined): TvLook {
  return raw === 'daylight' ? 'daylight' : 'night';
}

function load(): TvLook {
  try {
    return parseTvTheme(localStorage.getItem(TV_THEME_KEY));
  } catch {
    return 'night';
  }
}

@Injectable({ providedIn: 'root' })
export class TvTheme {
  private readonly _look = signal<TvLook>(load());
  readonly look = this._look.asReadonly();

  toggle(): void {
    const next = this._look() === 'night' ? 'daylight' : 'night';
    this._look.set(next);
    try {
      localStorage.setItem(TV_THEME_KEY, next);
    } catch {
    }
  }
}
