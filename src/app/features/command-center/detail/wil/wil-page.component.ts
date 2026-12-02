import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../../data/turnout.store';
import { Registered, registeredOf } from '../../../../domain/stats/registered';
import { Counts } from '../../../../domain/stats/stats';
import { turnout } from '../../../../domain/stats/turnout';
import { BandStripComponent } from '../charts/band-strip.component';
import { DetailHold } from '../detail-hold';
import { DetailState } from '../detail.state';
import { DtTPipe } from '../dt-t.pipe';
import { FactsComponent } from '../gov/facts.component';
import { factsModel } from '../gov/gov.model';
import { AgeBarsComponent } from '../parts/age-bars.component';
import { FlowComponent } from '../parts/flow.component';
import { GenderComponent } from '../parts/gender.component';
import { flowModel } from '../parts/place.model';
import { RhythmComponent } from '../parts/rhythm.component';
import { LocatorCardComponent } from './locator-card.component';
import { VillagesComponent } from './villages.component';
import { NamePipe } from '../../../../shared/ui/format.pipes';
import { name } from '../../../../domain/format';

@Component({
  selector: 'div[dtWilPage]',
  imports: [
    NamePipe,
    AgeBarsComponent,
    BandStripComponent,
    DtTPipe,
    FactsComponent,
    FlowComponent,
    GenderComponent,
    LocatorCardComponent,
    RhythmComponent,
    VillagesComponent,
  ],
  templateUrl: './wil-page.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WilPageComponent {
  readonly gid = input.required<string>();
  readonly wid = input.required<number>();

  private readonly stats = inject(TurnoutStore);
  private readonly detail = inject(DetailState);
  private readonly hold = inject(DetailHold);

  protected readonly gov = computed(() => this.stats.gov(this.gid()));
  protected readonly wil = computed(() => this.gov()?.wils.find((w) => w.id === this.wid()));
  private readonly own = computed(() => {
    this.hold.tick();
    return this.stats.wilayat(this.wid());
  });
  protected readonly villages = computed(() => {
    this.hold.tick();
    return this.stats.villages(this.wid());
  });
  protected readonly t = computed(() => {
    const w = this.wil();
    return w ? turnout(w) : 0;
  });
  protected readonly reg = computed((): Registered => {
    const w = this.wil();
    return w ? registeredOf(w) : { t: 0, m: 0, f: 0 };
  });
  protected readonly voted = computed((): Counts => ({
    t: this.wil()?.voted ?? 0,
    m: this.wil()?.votedM ?? 0,
    f: this.wil()?.votedF ?? 0,
  }));
  protected readonly flow = computed(() => flowModel(this.own()?.pop, this.reg(), this.voted()));
  protected readonly series = computed(() => {
    const w = this.wil();
    return { hours: w?.hours ?? [], reg: w?.reg ?? 0 };
  });
  protected readonly facts = computed(() =>
    factsModel(
      (this.villages() ?? []).map((v) => ({ id: v.id, name: name(v), reg: v.reg, voted: v.voted })),
      this.wil()?.ages ?? null,
    ),
  );
  protected readonly strip = computed(() =>
    (this.villages() ?? []).map((v) => ({ id: v.id, name: name(v), t: v.t })),
  );

  protected sibling(wil: number): void {
    this.detail.sibling({ gov: this.gid(), wil });
  }
  protected open(vil: number): void {
    this.detail.open({ gov: this.gid(), wil: this.wid(), vil });
  }
}
