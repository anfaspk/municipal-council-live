import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../domain/format';
import { LiveTextDirective } from '../../motion/live.directive';
import { PhIconComponent, type PhIconName } from './ph-icon.component';

export type StatTone = 'pop' | 'reg' | 'unr' | 'vot';
export interface StatCard {
  tone: StatTone;
  label: string;
  value: number | null;
  share: string;
  fig: string;
}
const ICONS: Record<StatTone, PhIconName> = {
  pop: 'people',
  reg: 'reg',
  unr: 'unreg',
  vot: 'ballot',
};

@Component({
  selector: 'ul[mjStatCards]',
  imports: [LiveTextDirective, PhIconComponent],
  styleUrl: './stat-cards.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'mj-scards',
    '[class.row]': 'row()',
    '[attr.tabindex]': 'row() ? 0 : null',
  },
  template: `@for (c of shown(); track c.tone) {<li [class]="'mj-scard ' + c.tone"><span class="mj-scard-ic"><svg [mjPhIcon]="c.icon"></svg></span><b class="mj-scard-n" [attr.data-fig]="c.fig" [mjLive]="c.text" liveIntro></b><span class="mj-scard-l">{{ c.label }}</span>@if (c.share) {<span class="mj-scard-p" [mjLive]="c.share" liveIntro></span>}</li>}`,
})
export class StatCardsComponent {
  readonly cards = input.required<readonly StatCard[]>();
  readonly row = input(false);
  protected readonly shown = computed(() =>
    this.cards().map((c) => ({
      ...c,
      icon: ICONS[c.tone],
      text: c.value === null ? '—' : fmt(c.value),
    })),
  );
}
