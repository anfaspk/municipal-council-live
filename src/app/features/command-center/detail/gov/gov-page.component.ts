import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../../data/turnout.store';
import { pct } from '../../../../domain/format';
import { Registered, registeredOf } from '../../../../domain/stats/registered';
import { Counts } from '../../../../domain/stats/stats';
import { band, turnout } from '../../../../domain/stats/turnout';
import { SegComponent, SegItem } from '../../../../shared/ui/seg.component';
import { RankedListComponent } from '../charts/ranked-list.component';
import { RankInput, RankSort } from '../charts/ranked.model';
import { dt } from '../detail-strings';
import { DetailState } from '../detail.state';
import { DtTPipe } from '../dt-t.pipe';
import { AgeBarsComponent } from '../parts/age-bars.component';
import { FlowComponent } from '../parts/flow.component';
import { GenderComponent } from '../parts/gender.component';
import { flowModel } from '../parts/place.model';
import { RhythmComponent } from '../parts/rhythm.component';
import { FactsComponent } from './facts.component';
import { GlanceComponent } from './glance.component';
import { factsModel, glanceModel } from './gov.model';
import { RegionCardComponent } from './region-card.component';
import { NamePipe } from '../../../../shared/ui/format.pipes';

const SORTS: readonly RankSort[] = ['turnout', 'votes', 'name'];

@Component({
  selector: 'div[dtGovPage]',
  imports: [
    NamePipe,
    AgeBarsComponent,
    DtTPipe,
    FactsComponent,
    FlowComponent,
    GlanceComponent,
    GenderComponent,
    RankedListComponent,
    RegionCardComponent,
    RhythmComponent,
    SegComponent,
  ],
  templateUrl: './gov-page.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GovPageComponent {
  readonly gid = input.required<string>();

  private readonly stats = inject(TurnoutStore);
  private readonly detail = inject(DetailState);
  protected readonly pct = pct;
  protected readonly sorts: SegItem[] = SORTS.map((v) => ({ v, label: dt('dtSort.' + v) }));
  protected readonly sort = signal<RankSort>('turnout');
  protected readonly hot = signal<number | null>(null);

  protected readonly gov = computed(() => this.stats.gov(this.gid()));
  protected readonly t = computed(() => {
    const g = this.gov();
    return g ? turnout(g) : 0;
  });
  protected readonly band = computed(() => band(this.t()));
  protected readonly reg = computed((): Registered => {
    const g = this.gov();
    return g ? registeredOf(g) : { t: 0, m: 0, f: 0 };
  });
  protected readonly voted = computed((): Counts => ({
    t: this.gov()?.voted ?? 0,
    m: this.gov()?.votedM ?? 0,
    f: this.gov()?.votedF ?? 0,
  }));
  protected readonly flow = computed(() => flowModel(this.gov()?.pop, this.reg(), this.voted()));
  protected readonly ranking = computed((): RankInput<number>[] =>
    (this.gov()?.wils ?? []).map((w) => ({ id: w.id, name: w.name, reg: w.reg, voted: w.voted })),
  );
  protected readonly glance = computed(() => glanceModel(this.ranking(), this.gov()?.hours ?? []));
  protected readonly facts = computed(() => factsModel(this.ranking(), this.gov()?.ages ?? null));
  protected readonly series = computed(() => {
    const g = this.gov();
    return { hours: g?.hours ?? [], reg: g?.reg ?? 0 };
  });

  protected open(wil: number): void {
    this.detail.open({ gov: this.gid(), wil });
  }
}
