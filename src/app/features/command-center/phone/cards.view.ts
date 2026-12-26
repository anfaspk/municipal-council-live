import { computed, inject, Injectable, type Signal } from '@angular/core';
import { pctOf } from '../../../domain/format';
import type { StatCard, StatTone } from '../../../shared/ui/phone/stat-cards.component';
import { CardsPref } from './cards-pref';
import { CARD_TONES, type CardFigure } from './phone-dash.model';
import { pd } from './phone-dash-strings';

@Injectable()
export abstract class CardsView {
  protected readonly pref = inject(CardsPref);
  readonly choice = this.pref.choice;
  protected abstract readonly figures: Signal<readonly CardFigure[]>;
  protected abstract fig(tone: StatTone): string;

  readonly cards = computed((): StatCard[] => {
    const off = this.choice().off;
    return this.figures()
      .filter((c) => !off.includes(c.tone))
      .map((c) => ({
        tone: c.tone,
        label: pd('pdCard-' + c.tone),
        value: c.value,
        share: c.value !== null && c.of ? pctOf(c.value, c.of) : '',
        fig: this.fig(c.tone),
      }));
  });
  readonly picks = computed(() => {
    const off = this.choice().off;
    return CARD_TONES.map((tone) => {
      const on = !off.includes(tone);
      return {
        tone,
        label: pd('pdCard-' + tone),
        on,
        last: on && off.length === CARD_TONES.length - 1,
      };
    });
  });
  setRow(row: boolean): void {
    this.pref.setRow(row);
  }
  toggle(tone: StatTone): void {
    this.pref.toggle(tone);
  }
}
