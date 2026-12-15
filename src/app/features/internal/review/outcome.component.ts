import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import type { Failure, FailKind } from './review-address';
import { RvTPipe } from './review-strings';
import { ReviewStore } from './review.store';

const FAIL_KEY: Record<FailKind, string> = {
  key: 'rvFailKey',
  gone: 'rvFailGone',
  bad: 'rvFailBad',
  big: 'rvFailBig',
  busy: 'rvFailBusy',
  server: 'rvFailServer',
  refused: 'rvFailRefused',
  timeout: 'rvFailTimeout',
  network: 'rvFailNetwork',
};

@Component({
  selector: '[rvFail]',
  imports: [RvTPipe],
  template: `<p class="rv-fail-l">{{ key(rvFail().kind) | rvT }}</p>
    @if (rvFail().message; as m) {
      <p class="rv-fail-m" dir="auto">{{ m }}</p>
    }
    @if (rvFail().trace; as id) {
      <p class="rv-fail-t">{{ 'rvTrace' | rvT: { id: id } }}</p>
    }
    @if (retry() && canRetry()) {
      <button class="mj-btn rv-retry" type="button" (click)="again.emit()">
        {{ 'rvRetry' | rvT }}
      </button>
    }`,
  host: { class: 'rv-fail' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FailComponent {
  readonly rvFail = input.required<Failure>();
  readonly retry = input(false);
  readonly again = output();
  protected key(k: FailKind): string {
    return FAIL_KEY[k];
  }
  protected canRetry(): boolean {
    const k = this.rvFail().kind;
    return k === 'server' || k === 'busy' || k === 'network' || k === 'timeout' || k === 'bad';
  }
}

@Component({
  selector: '[rvOutcome]',
  imports: [RvTPipe, FailComponent],
  template: `@if (store.outcome(); as o) {
    <div class="rv-outcome" role="status" [class.bad]="!o.ok">
      @if (o.ok) {
        @if (o.message) {
          <p class="rv-fail-m" dir="auto">{{ o.message }}</p>
        }
        <p class="rv-outcome-n">
          {{ 'rvChanged' | rvT: { changed: o.changed, requested: o.requested } }}
        </p>
      } @else {
        @if (o.failure; as f) {
          <div [rvFail]="f"></div>
        }
        @if (o.requested) {
          <p class="rv-outcome-n">
            {{ 'rvChanged' | rvT: { changed: o.changed, requested: o.requested } }}
          </p>
        }
        @if (o.unsent) {
          <p class="rv-outcome-n">{{ 'rvUnsent' | rvT: { n: o.unsent } }}</p>
        }
      }
      <button class="mj-btn rv-dismiss" type="button" (click)="store.outcome.set(null)">
        {{ 'rvDismiss' | rvT }}
      </button>
    </div>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OutcomeComponent {
  protected readonly store = inject(ReviewStore);
}
