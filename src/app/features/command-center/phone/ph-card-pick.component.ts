import {
  ChangeDetectionStrategy,
  Component,
  inject,
  model,
  ViewEncapsulation,
} from '@angular/core';
import { SheetComponent } from '../../../shared/ui/sheet/sheet.component';
import { PdTPipe } from './pd-t.pipe';
import { CardsView } from './cards.view';

@Component({
  selector: 'div[phCardPick]',
  imports: [PdTPipe, SheetComponent],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog mjSheet [label]="'pdChoose' | pdT" [(open)]="open"><h2 class="ph-pick-h">{{ 'pdChoose' | pdT }}</h2><p class="ph-pick-d">{{ 'pdChooseD' | pdT }}</p>
    @for (c of view.picks(); track c.tone) {<label class="ph-pick" [class]="c.tone"><i aria-hidden="true"></i><span>{{ c.label }}</span><input type="checkbox" [checked]="c.on" [disabled]="c.last" (change)="view.toggle(c.tone)"></label>}</dialog>`,
})
export class PhCardPickComponent {
  readonly open = model.required<boolean>();
  protected readonly view = inject(CardsView);
}
