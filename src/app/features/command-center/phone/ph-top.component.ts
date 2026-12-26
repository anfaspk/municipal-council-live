import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { TurnoutStore } from '../../../data/turnout.store';
import { LangSwitchComponent } from '../../../shared/ui/lang-switch.component';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhTPipe } from '../../../shared/ui/phone/ph-t.pipe';
import { TurnoutCardComponent } from '../../../shared/ui/phone/turnout-card.component';
import { PdTPipe } from './pd-t.pipe';
import { PhoneDashView } from './phone-dash.view';

@Component({
  selector: 'div[phTop]',
  imports: [LangSwitchComponent, PdTPipe, PhIconComponent, PhTPipe, TurnoutCardComponent],
  host: { class: 'ph-top' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section mjTurnout fig="nat" [label]="'pdHPct' | pdT" [figs]="view.figs()" [bar]="true" [live]="view.live()" [note]="view.note()" [stale]="view.stale()">
    <span tools class="ph-tools"><button type="button" class="ph-tool" [class.busy]="refresh.busy()" [attr.aria-label]="(refresh.busy() ? 'phRefreshing' : 'phRefresh') | phT" [attr.aria-disabled]="refresh.busy() || null" (click)="refresh.ask()"><svg mjPhIcon="refresh"></svg></button><button mjLang class="ph-tool"><svg mjPhIcon="globe"></svg></button></span></section>`,
})
export class PhTopComponent {
  protected readonly view = inject(PhoneDashView);
  protected readonly refresh = inject(TurnoutStore).refresh;
}
