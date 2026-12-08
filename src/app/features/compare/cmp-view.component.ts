import { ChangeDetectionStrategy, Component, model, ViewEncapsulation } from '@angular/core';
import { CmpTPipe } from './cmp-t.pipe';

@Component({
  selector: 'span[cmpView]',
  imports: [CmpTPipe],
  host: { class: 'cmp-view-w' },
  template: `<button type="button" class="cmp-view" [attr.aria-pressed]="table()" (click)="table.set(!table())">
    @if (table()) {
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 16V9M8 16V4M13 16V7M18 16V11" /></svg>
      {{ 'cmpShowChart' | cmpT }}
    } @else {
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
      {{ 'cmpShowTable' | cmpT }}
    }
  </button>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpViewComponent {
  readonly table = model(false);
}
