import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { CountStore } from '../../../data/count.store';
import { cf } from './cf-strings';

@Component({
  selector: 'span[cfLive]',
  host: { class: 'cf-live', '[class.stale]': '!!at()' },
  template: `<i aria-hidden="true"></i>{{ text() }}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfLiveComponent {
  protected readonly at = inject(CountStore).staleAt;
  protected readonly text = computed(() => {
    const t = this.at();
    return t ? cf('figuresAt', { t }) : cf('cfLive');
  });
}
