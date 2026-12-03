import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../data/turnout.store';
import { Band } from '../../../domain/stats/turnout';
import { CountUpDirective, CountUpGroup } from '../../../shared/motion/count-up.directive';
import { DigitsPipe, FmtPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { GaugeComponent } from '../../../shared/ui/gauge.component';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { DeepWil, deepView } from './map-full.model';

/** Short band names: what the pill beside the name says. */
const BAND_KEY: Record<Band, string> = { low: 'mfLow', mid: 'mfMid', high: 'mfHigh' };

/** The full-screen map's deep dive: the chosen governorate, or all of Oman. */
@Component({
  selector: 'aside[mfDeep]',
  imports: [CountUpDirective, DigitsPipe, FmtPipe, GaugeComponent, GlyphComponent, PctPipe, TPipe],
  providers: [CountUpGroup],
  host: { class: 'mf-deep', '[attr.aria-label]': 'view().name' },
  templateUrl: './map-deep.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapDeepComponent {
  private readonly state = inject(CommandCenterState);
  private readonly stats = inject(TurnoutStore);
  protected readonly bandKey = BAND_KEY;
  /* `side` follows the choice 140 ms later, so a sweep over the map does not rebuild it each time */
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

  /* few wilayats under it: the podium stands taller (_deep.scss) */
  protected readonly free = computed(() => Math.max(0, 6 - this.view().rest.length));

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
