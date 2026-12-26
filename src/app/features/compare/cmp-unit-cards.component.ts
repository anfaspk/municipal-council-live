import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { digits, pct } from '../../domain/format';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpTPipe } from './cmp-t.pipe';
import { UnitCard } from './compare-units.model';

@Component({
  selector: 'ol[cmpUnitCards]',
  imports: [LiveTextDirective, CmpTPipe, IconComponent],
  host: { class: 'cmp-ucards' },
  template: `@for (u of cards(); track u.id; let i = $index) {
    <li [style.--i]="i">
      <button type="button" class="cmp-ucard" [attr.aria-label]="'cmpOpen' | cmpT: { n: nameOf()(u.id, u.ar) }" (click)="open.emit(u.id)">
        <span class="cmp-uc-n">{{ digits(i + 1) }}</span>
        <span class="cmp-uc-name">
          <b>{{ nameOf()(u.id, u.ar) }}</b>
          @if (u.sub) {
            <small>{{ u.sub }}</small>
          }
        </span>
        <span class="cmp-uc-t" [attr.data-fig]="'cmp.unit.' + u.id" [mjLive]="u.turnout === null ? '—' : pct(u.turnout)"></span>
        <svg class="cmp-uc-go mj-turn" [mjIcon]="'prev'"></svg>
        <span class="cmp-uc-bars" aria-hidden="true">
          @for (b of u.bars; track b.code) {
            <span class="cmp-uc-row" [class.last]="b.last" [style.--c]="b.color">
              <span class="cmp-uc-y"><i></i>{{ b.year }}</span>
              <span class="cmp-uc-track"><i [style.--k]="b.k" [style.--i]="i"></i></span>
              <span class="cmp-uc-v" [mjLive]="b.text"></span>
            </span>
          }
        </span>
      </button>
    </li>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpUnitCardsComponent {
  readonly cards = input.required<readonly UnitCard[]>();
  readonly nameOf = input.required<(id: number, ar: string) => string>();
  readonly open = output<number>();
  protected readonly pct = pct;
  protected readonly digits = digits;
}
