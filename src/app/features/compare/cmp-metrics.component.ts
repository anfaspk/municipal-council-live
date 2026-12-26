import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { IconComponent, IconName } from '../../shared/ui/icon.component';
import { CmpTPipe } from './cmp-t.pipe';
import { MetricKey, metricPanels } from './compare-panels.model';

const HEAD: Record<MetricKey, { key: string; icon: IconName }> = {
  registered: { key: 'cmpRegistered', icon: 'people' },
  voted: { key: 'cmpVoted', icon: 'ballot' },
  not: { key: 'cmpNotVoted', icon: 'close' },
  turnout: { key: 'cmpTurnout', icon: 'gauge' },
};

@Component({
  selector: 'section[cmpMetrics]',
  imports: [LiveTextDirective, CmpTPipe, IconComponent],
  template: `@for (p of panels(); track p.key; let pi = $index) {
    <article class="mj-glass cmp-met" [attr.data-k]="p.key" [style.--i]="pi">
      <header class="cmp-met-h">
        <span class="cmp-met-ic" aria-hidden="true"><svg [mjIcon]="head[p.key].icon"></svg></span>
        <h3>{{ head[p.key].key | cmpT }}</h3>
      </header>
      <ol class="cmp-met-rows">
        @for (r of p.rows; track r.code; let ri = $index) {
          <li class="cmp-met-row" [class.last]="r.last" [style.--c]="r.color">
            <span class="cmp-met-el">{{ r.label }}</span>
            <b class="cmp-met-v" [attr.data-fig]="'cmp.' + r.code + '.m.' + p.key" [mjLive]="r.text"></b>
            <span class="cmp-met-bar" aria-hidden="true"><i [style.--k]="r.k" [style.--i]="ri"></i></span>
            <small class="cmp-met-note" [attr.aria-hidden]="r.note ? null : 'true'">{{ r.note || '\u00a0' }}</small>
          </li>
        }
      </ol>
    </article>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpMetricsComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly head = HEAD;
  protected readonly panels = computed(() => metricPanels(this.els()));
}
