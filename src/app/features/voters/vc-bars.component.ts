import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../domain/format';
import { VtTypesView } from '../../domain/voters/voters-view';
import { colorOf, shareOf } from './voters.model';

@Component({
  selector: 'ol[vcBars]',
  host: { class: 'vc-bars', '[class.lit-on]': 'lit() !== null' },
  template: `@for (r of view().rows; track r.type.id) {
    @let main = show() === 'pct' ? share(r.x) : fig(r.x);
    @let side = show() === 'pct' ? fig(r.x) : share(r.x);
    <li class="vc-bar" [class.none]="r.type.id === 0" [class.lit]="r.type.id === lit()" [style.--c]="color(r.type.id)">
      <button
        type="button"
        class="vc-bar-b"
        [attr.aria-pressed]="r.type.id === lit()"
        [attr.data-fig]="'vc.' + list() + '.' + r.type.id"
        (click)="pick.emit(r.type.id)"
      >
        <span class="vc-sw"></span>
        <span class="vc-bn">{{ label(r.type) }}</span>
        <b class="vc-bv">{{ main }}</b>
        <small class="vc-bs">{{ side }}</small>
        <span class="vc-bt" aria-hidden="true"><i [style.--k]="r.k"></i></span>
      </button>
    </li>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcBarsComponent {
  readonly view = input.required<VtTypesView>();
  readonly list = input.required<'work' | 'edu'>();
  readonly show = input<'count' | 'pct'>('count');
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected color = colorOf;
  protected label = name;
  protected fig(n: number | null): string {
    return n === null ? '—' : fmt(n);
  }
  protected share(n: number | null): string {
    return shareOf(n, this.view().total);
  }
}
