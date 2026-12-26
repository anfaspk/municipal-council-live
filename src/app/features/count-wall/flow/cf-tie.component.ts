import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { STAGE_TEXT } from '../draw/draw.model';
import { NamePipe } from '../../../shared/ui/format.pipes';
import { CfIconComponent } from './cf-icon.component';
import { cf } from './cf-strings';
import { CfTPipe } from './cf-t.pipe';
import { CountView } from './count.view';

const TIE_TEXT = { f1: 'cxTieF1', f2: 'cxTieF2', s: 'cxTieS2' } as const;

@Component({
  selector: 'div[cfTie]',
  imports: [CfIconComponent, CfTPipe, NamePipe],
  host: { class: 'cf-tie-host' },
  template: `@if (view.tie(); as t) {
    <div class="cf-tieline" [class.drawn]="t.state === 'drawn'">
      <b>{{ text() }}</b><small>{{ sub() }}</small>
      <button type="button" class="cf-btn gold" [attr.aria-label]="'cxTossGoL' | cfT: { w: (view.wil() | name) }" (click)="draw.emit()"><svg cfIcon="play"></svg>{{ 'cxTossGo' | cfT }}</button>
    </div>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfTieComponent {
  protected readonly view = inject(CountView);
  readonly draw = output<void>();
  protected readonly text = computed(() => {
    const t = this.view.tie();
    if (!t) return '';
    return cf(t.state === 'drawn' ? 'cxDrawn' : t.kind ? TIE_TEXT[t.kind] : 'cxTie');
  });
  protected readonly sub = computed(() => {
    const t = this.view.tie();
    if (!t) return '';
    return cf(t.state !== 'drawn' ? STAGE_TEXT[t.stage] : t.published ? 'cxResPub' : 'cxDrawnSub');
  });
}
