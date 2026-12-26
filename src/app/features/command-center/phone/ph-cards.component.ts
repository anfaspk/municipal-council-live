import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { StatCardsComponent } from '../../../shared/ui/phone/stat-cards.component';
import { PdTPipe } from './pd-t.pipe';
import { PhCardPickComponent } from './ph-card-pick.component';
import { CardsView } from './cards.view';

@Component({
  selector: 'section[phCards]',
  imports: [
    PdTPipe,
    PhCardPickComponent,
    PhIconComponent,
    SectionHeadComponent,
    StatCardsComponent,
  ],
  host: { class: 'ph-cards' },
  styleUrl: './ph-cards.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let title = heading() || ('pdStats' | pdT);
    <div mjSecHead icon="chart" [heading]="title" [line]="line()">
      <span class="ph-look" role="group" [attr.aria-label]="'pdLook' | pdT"><button type="button" [class.on]="!view.choice().row" [attr.aria-pressed]="!view.choice().row" [attr.aria-label]="'pdGrid' | pdT" (click)="view.setRow(false)"><svg mjPhIcon="grid"></svg></button><button type="button" [class.on]="view.choice().row" [attr.aria-pressed]="view.choice().row" [attr.aria-label]="'pdRow' | pdT" (click)="view.setRow(true)"><svg mjPhIcon="row"></svg></button></span>
      <button type="button" class="ph-tool box" aria-haspopup="dialog" [attr.aria-label]="'pdChoose' | pdT" (click)="asked.set(true); choosing.set(true)"><svg mjPhIcon="gridplus"></svg></button></div>
    <ul mjStatCards [cards]="view.cards()" [row]="view.choice().row" [attr.aria-label]="title"></ul>
    @defer (when asked()) {<div phCardPick [(open)]="choosing"></div>} @error {}`,
})
export class PhCardsComponent {
  readonly heading = input('');
  readonly line = input('');
  protected readonly view = inject(CardsView);
  protected readonly asked = signal(false);
  protected readonly choosing = signal(false);
}
