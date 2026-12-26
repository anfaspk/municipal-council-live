import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../data/turnout.store';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { DigitsPipe, FmtPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { GaugeComponent } from '../../../shared/ui/gauge.component';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../../command-center/command-center.state';
import { DsChartComponent } from './ds-chart.component';
import { mfT } from './map-full-strings';
import { DeepWil, deepView } from './map-full.model';

@Component({
  selector: 'aside[mfDeep]',
  imports: [
    CountUpDirective,
    DigitsPipe,
    FmtPipe,
    GaugeComponent,
    GlyphComponent,
    DsChartComponent,
    LiveTextDirective,
    PctPipe,
    TPipe,
  ],
  providers: [CountUpGroup],
  host: { class: 'mf-deep', '[attr.aria-label]': 'view().name' },
  templateUrl: './map-deep.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapDeepComponent {
  private readonly state = inject(CommandCenterState);
  private readonly stats = inject(TurnoutStore);
  protected readonly mf = mfT;
  protected readonly ms = 1000;
  protected readonly view = computed(() => {
    const id = this.state.side(),
      g = id ? this.stats.gov(id) : null;
    return deepView(
      g,
      this.stats.govs(),
      this.stats.national(),
      g ? this.stats.rankOf(g.id) : null,
    );
  });

  protected readonly gov = computed(() => {
    const id = this.state.side();
    return (id ? this.stats.gov(id)?.apiId : null) ?? null;
  });

  constructor() {
    /* figures count on from what is shown, from one governorate to the next */
    inject(CountUpGroup).live = true;
  }

  private inside(w: DeepWil): boolean {
    return this.state.pinned() === w.gov;
  }
  protected lit(w: DeepWil): boolean {
    return this.inside(w) && (w.name === this.state.wilHot() || w.name === this.state.wilSel());
  }
  protected over(w: DeepWil | null): void {
    if (!w) this.state.wilHot.set(null);
    else if (this.inside(w)) this.state.wilHot.set(w.name);
  }
  protected pick(w: DeepWil): void {
    if (this.inside(w)) this.state.pickWil(w.name);
    else this.state.open(w.gov);
  }
}
