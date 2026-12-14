import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { HvCol, HvLine } from './hourly.view';

@Component({
  selector: 'div[mfHvChart]',
  host: {
    class: 'mf-hvc',
    dir: 'ltr',
    '[class.big]': 'big()',
    '[class.cum]': '!!lines()',
  },
  template: `@if (ticks(); as tk) {
      <div class="mf-hvy" aria-hidden="true">
        @for (x of tk; track $index) {
          <span class="mj-num" [style.--f]="$index / (tk.length - 1)">{{ x }}</span>
        }
      </div>
    }
    <div class="mf-hvp">
      <div class="mf-hvgrid" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <ol class="mf-hvcols" [attr.aria-hidden]="!big()">
        @for (c of cols(); track c.h; let i = $index) {
          <li
            class="mf-hvg"
            [class.on]="i === at()"
            [class.run]="c.state === 'run'"
            [class.soon]="c.state === 'soon'"
            [attr.data-i]="i"
            [attr.aria-label]="c.aria"
            [attr.aria-current]="i === at() ? 'true' : null"
          >
            @for (b of c.bars; track b.e) {
              <span
                class="mf-hvb"
                [class]="b.e"
                [class.nil]="b.k === null"
                [class.run]="b.run"
                [style.--k]="b.k ?? 0"
              ></span>
            }
            @if (c.lead) {
              <i class="mf-hvw" [class]="c.lead" aria-hidden="true"></i>
            }
          </li>
        }
      </ol>
      @if (lines(); as ls) {
        <svg
          class="mf-hvl"
          [attr.viewBox]="'0 0 ' + cols().length + ' 100'"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          @for (l of ls; track l.e) {
            @if (l.pts) {
              <polyline [class]="l.e" [attr.points]="l.pts" vector-effect="non-scaling-stroke" />
            }
          }
        </svg>
      }
    </div>
    <div class="mf-hvx" aria-hidden="true">
      @for (c of cols(); track c.h; let i = $index) {
        <span class="mj-num" [class.on]="i === at()">{{ c.tick }}</span>
      }
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HourlyChartComponent {
  readonly cols = input.required<readonly HvCol[]>();
  readonly at = input(-1);
  readonly lines = input<readonly HvLine[] | null>(null);
  readonly ticks = input<readonly string[] | null>(null);
  readonly big = input(false);
}
