import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { dirOf, lang } from '../../../domain/locale';

@Component({
  selector: 'div[phSkel]',
  styleUrl: './phone-skeleton.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'mj-root ph-skel',
    'data-form': 'flow',
    'data-theme': 'daylight',
    '[attr.dir]': 'pageDir',
    '[attr.lang]': 'pageLang',
    'aria-busy': 'true',
  },
  template: `<p class="mj-sr" role="status">{{ busy }}</p><div inert><header class="ph-sk-head"><b>{{ heading }}</b></header>
    <main class="ph-sk-feed"><i class="top"></i><i class="head"></i><div><i></i><i></i><i></i><i></i></div><i class="rows"></i></main><i class="ph-sk-bar"></i></div>`,
})
export class PhoneSkeletonComponent {
  protected readonly pageDir = dirOf();
  protected readonly pageLang = lang();
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly busy = t('loadingFigures');
}
