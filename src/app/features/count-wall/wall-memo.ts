import { Injectable } from '@angular/core';

export interface WallPlace {
  key: string;
  wid: number | null;
  paused: boolean;
}

const AGAIN = 2000;

@Injectable({ providedIn: 'root' })
export class WallMemo {
  private kept: { place: WallPlace; at: number } | null = null;

  keep(place: WallPlace): void {
    this.kept = { place, at: performance.now() };
  }
  take(): WallPlace | null {
    const k = this.kept;
    this.kept = null;
    return k && performance.now() - k.at < AGAIN ? k.place : null;
  }
}
