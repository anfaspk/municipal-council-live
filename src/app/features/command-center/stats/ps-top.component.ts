import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { ScreenState } from '../../../core/screen/screen.state';
import { TurnoutStore } from '../../../data/turnout.store';
import { fmt, name } from '../../../domain/format';
import { REGIONS, regionName, regionWils } from '../../../domain/places/places';
import { keepEdge } from '../../../shared/ui/phone/edge-pad';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhTPipe } from '../../../shared/ui/phone/ph-t.pipe';
import { PhoneHeadComponent } from '../../../shared/ui/phone/phone-head.component';
import { PickComponent, type PickOption } from '../../../shared/ui/phone/pick.component';
import { DetailState } from '../detail/detail.state';
import { ps } from './phone-stats-strings';
import { PsTPipe } from './ps-t.pipe';
import { StatsView } from './stats.view';

const ALL = '';

@Component({
  selector: 'div[psTop]',
  imports: [PhIconComponent, PhoneHeadComponent, PhTPipe, PickComponent, PsTPipe],
  host: { class: 'ps-top' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let a = view.at();
    <header mjPhoneHead [heading]="heading" [sub]="a?.vil === undefined ? ('phTab-stats' | phT) : view.title()" [canBack]="a?.vil !== undefined" [busy]="refresh.busy()" (back)="detail.up()" (refresh)="refresh.ask()" (menu)="screen.menu.set(true)"></header>
    @if (a?.vil === undefined) {<div class="ps-picks">
      <div mjPick class="wide" [icon]="a ? 'pin' : 'globe'" [label]="'psGov' | psT" [options]="govs" [value]="a?.gov ?? ''" (valueChange)="toGov($event)"></div>
      @if (a) {<div mjPick icon="town" [label]="'psWil' | psT" [options]="wils()" [value]="wil()" (valueChange)="toWil(a.gov, $event)"></div>
        @if (a.wil !== undefined) {<button type="button" class="ps-vils" aria-haspopup="dialog" (click)="view.vils.set(true)"><span class="ps-vils-ic"><svg mjPhIcon="town"></svg></span><span class="ps-vils-t"><small>{{ 'psVils' | psT }}</small><b>{{ 'psViewAll' | psT }}</b></span><i>{{ count() }}</i></button>}}</div>}`,
})
export class PsTopComponent {
  protected readonly view = inject(StatsView);
  protected readonly detail = inject(DetailState);
  protected readonly screen = inject(ScreenState);
  protected readonly refresh = inject(TurnoutStore).refresh;
  protected readonly heading = (t('title').split(' · ')[0] ?? '').trim();
  protected readonly govs: PickOption[] = [
    { v: ALL, label: ps('psAllGovs') },
    ...REGIONS.map((r) => ({ v: String(r.id), label: regionName(r.id) })),
  ];
  protected readonly wils = computed<PickOption[]>(() => [
    { v: ALL, label: ps('psAllWils') },
    ...regionWils(Number(this.view.at()?.gov)).map((w) => ({ v: String(w.id), label: name(w) })),
  ]);
  protected readonly wil = computed(() => String(this.view.at()?.wil ?? ALL));
  protected readonly count = computed(() => {
    const list = this.view.villages();
    return list ? fmt(list.length) : '…';
  });

  constructor() {
    keepEdge('start');
  }

  protected toGov(gov: string): void {
    if (!gov) this.detail.close();
    else if (this.view.at()) this.detail.sibling({ gov });
    else this.detail.open({ gov });
  }
  protected toWil(gov: string, wil: string): void {
    if (!wil) this.detail.up();
    else if (this.view.at()?.wil !== undefined) this.detail.sibling({ gov, wil: +wil });
    else this.detail.open({ gov, wil: +wil });
  }
}
