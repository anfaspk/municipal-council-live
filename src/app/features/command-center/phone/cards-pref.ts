import { Injectable, signal } from '@angular/core';
import type { StatTone } from '../../../shared/ui/phone/stat-cards.component';
import { type CardsChoice, parseCards, toggleCard, type TopBy } from './phone-dash.model';

export const CARDS_KEY = 'majlis.cards';

@Injectable({ providedIn: 'root' })
export class CardsPref {
  private readonly _choice = signal<CardsChoice>(load());
  readonly choice = this._choice.asReadonly();
  readonly topBy = signal<TopBy>('votes');

  setRow(row: boolean): void {
    this.keep({ ...this._choice(), row });
  }
  toggle(tone: StatTone): void {
    this.keep(toggleCard(this._choice(), tone));
  }
  private keep(c: CardsChoice): void {
    this._choice.set(c);
    try {
      localStorage.setItem(CARDS_KEY, JSON.stringify(c));
    } catch {
    }
  }
}

function load(): CardsChoice {
  try {
    return parseCards(localStorage.getItem(CARDS_KEY));
  } catch {
    return parseCards(null);
  }
}
