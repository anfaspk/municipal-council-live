import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { RvTPipe } from './review-strings';
import { ReviewStore } from './review.store';
import { ReviewView } from './review.view';

@Component({
  selector: 'dialog[rvConfirm]',
  imports: [RvTPipe],
  template: `@if (view.ask(); as a) {
    <h2 class="rv-h" id="rv-confirm-h">
      {{ (a.isActive ? 'rvConfirmApprove' : 'rvConfirmDisapprove') | rvT: { n: a.ids.length } }}
    </h2>
    <div class="rv-dlg-foot">
      <button class="mj-btn rv-cancel" type="button" (click)="view.ask.set(null)">
        {{ 'rvCancel' | rvT }}
      </button>
      <button
        class="mj-btn gold rv-confirm-go"
        type="button"
        [class.no]="!a.isActive"
        [disabled]="store.busy()"
        (click)="go()"
      >
        {{ 'rvConfirmGo' | rvT }}
      </button>
    </div>
  }`,
  host: {
    class: 'rv-dlg rv-confirm',
    role: 'alertdialog',
    'aria-labelledby': 'rv-confirm-h',
    '(close)': 'view.ask.set(null)',
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmComponent {
  protected readonly view = inject(ReviewView);
  protected readonly store = inject(ReviewStore);
  private readonly dlg: HTMLDialogElement = inject(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      const on = this.view.ask() !== null;
      if (on && !this.dlg.open) this.dlg.showModal();
      else if (!on && this.dlg.open) this.dlg.close();
    });
  }

  protected go(): void {
    const a = this.view.ask();
    if (!a) return;
    this.view.ask.set(null);
    void this.store.approve(a.kind, a.ids, a.isActive);
  }
}
