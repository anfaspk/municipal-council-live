import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TvMemo {
  key: string | null = null;
  lit: number | null = null;
  order: readonly number[] = [];
  paused = false;

  keep(key: string): void {
    this.key = key;
    this.lit = null;
    this.order = [];
  }
  clear(): void {
    this.paused = false;
    this.key = null;
    this.lit = null;
    this.order = [];
  }
}
