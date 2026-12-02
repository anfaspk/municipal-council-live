import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../../data/turnout.store';
import { VillageDetail } from '../../../../domain/stats/place';
import { registered } from '../../../../domain/stats/registered';
import { DetailHold } from '../detail-hold';
import { DetailState } from '../detail.state';
import { DtTPipe } from '../dt-t.pipe';
import { AgeBarsComponent } from '../parts/age-bars.component';
import { FlowComponent } from '../parts/flow.component';
import { GenderComponent } from '../parts/gender.component';
import { flowModel } from '../parts/place.model';
import { LocatorCardComponent } from '../wil/locator-card.component';
import { VillagesComponent } from '../wil/villages.component';
import { VilFactsComponent } from './vil-facts.component';
import { vilList } from './vil.model';
import { YetComponent } from './yet.component';
import { NamePipe } from '../../../../shared/ui/format.pipes';

type Shown = VillageDetail | undefined;

const SKEL = [0, 1, 2, 3, 4, 5],
  SKEL3 = [0, 1, 2],
  SKEL4 = [0, 1, 2, 3];

@Component({
  selector: 'div[dtVilPage]',
  imports: [
    NamePipe,
    AgeBarsComponent,
    DtTPipe,
    FlowComponent,
    GenderComponent,
    LocatorCardComponent,
    VilFactsComponent,
    VillagesComponent,
    YetComponent,
  ],
  host: { '[class.dt-busy]': 'busy()' },
  templateUrl: './vil-page.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VilPageComponent {
  readonly gid = input.required<string>();
  readonly wid = input.required<number>();
  readonly vid = input.required<number>();

  private readonly stats = inject(TurnoutStore);
  private readonly detail = inject(DetailState);
  private readonly hold = inject(DetailHold);
  protected readonly skel = SKEL;
  protected readonly skel3 = SKEL3;
  protected readonly skel4 = SKEL4;

  protected readonly gov = computed(() => this.stats.gov(this.gid()));
  protected readonly villages = computed(() => {
    this.hold.tick();
    const list = this.stats.villages(this.wid());
    return list && vilList(list, this.vid(), (id) => this.stats.villageDetail(id));
  });
  private last: Shown;
  protected readonly data = computed((): Shown => {
    this.hold.tick();
    return (this.last = this.stats.villageDetail(this.vid()) ?? this.last);
  });
  protected readonly busy = computed(() => {
    const d = this.data();
    return !!d && d.id !== this.vid();
  });
  protected readonly flow = computed(() => {
    const d = this.data();
    return d ? flowModel(d.pop, registered(d.reg, d), d.voted, d.notVoted) : null;
  });
  protected readonly registered = registered;
  protected readonly none = computed(() => this.data()?.voted.t === 0);
  protected openWil(wil: number): void {
    this.detail.open({ gov: this.gid(), wil });
  }
  protected sibling(vil: number): void {
    this.detail.sibling({ gov: this.gid(), wil: this.wid(), vil });
  }
}
