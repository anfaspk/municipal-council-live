import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';

@Component({
  selector: 'div[lsOff]',
  imports: [IconComponent, TPipe],
  host: {
    class: 'ls-off',
    '[class.ls-off-big]': 'big()',
    role: 'status',
    'aria-live': 'polite',
  },
  styleUrls: ['./stream-off.scss'],
  template: `<span class="ls-off-mark" aria-hidden="true"
      ><i class="ls-off-ring"></i><i class="ls-off-ring"></i><svg [mjIcon]="'antenna'"></svg></span
    ><b class="ls-off-t">{{ 'streamNone' | t }}</b
    ><span class="ls-off-s">{{ 'streamNoneSub' | t }}</span>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreamOffComponent {
  readonly big = input(false);
}
