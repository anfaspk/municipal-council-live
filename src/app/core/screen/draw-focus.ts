import { Injectable } from '@angular/core';
import { CWil } from '../../domain/count/count';
import { drawBootWil } from './screen-prefs';

export interface DrawWish {
  id: number;
  play: boolean;
}

@Injectable({ providedIn: 'root' })
export class DrawFocus {
  private wish: DrawWish | null = null;
  private back: { gid: string; id: number } | null = null;
  private winners: { gid: string; id: number } | null = null;
  private view: { id: number; full: boolean } | null = null;
  played: number | null = null;

  constructor() {
    const id = drawBootWil(location.search);
    if (id !== null) this.wish = { id, play: false };
  }

  open(w: CWil): void {
    this.wish = { id: w.id, play: !w.drawn };
    this.back = { gid: w.gid, id: w.id };
    this.winners = null;
  }
  openFromWinners(gid: string, id: number, drawn: boolean): void {
    this.wish = { id, play: !drawn };
    this.back = null;
    this.winners = { gid, id };
  }
  fromWinners(): boolean {
    return this.winners !== null;
  }
  takeWinners(): { gid: string; id: number } | null {
    const b = this.winners;
    this.winners = null;
    return b;
  }
  take(): DrawWish | null {
    const w = this.wish;
    this.wish = null;
    return w;
  }
  takeBack(): { gid: string; id: number } | null {
    const b = this.back;
    this.back = null;
    return b;
  }

  keep(view: { id: number; full: boolean } | null): void {
    this.view = view;
  }
  kept(): { id: number; full: boolean } | null {
    return this.view;
  }
}
