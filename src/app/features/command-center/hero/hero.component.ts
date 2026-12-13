import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { TurnoutStore } from '../../../data/turnout.store';
import { CommandCenterState } from '../command-center.state';
import { yetOf } from '../../../domain/stats/turnout';
import { fmt } from '../../../domain/format';
import { BootFlag } from '../../../shared/motion/boot';
import { IncenseDirective } from '../../../shared/motion/incense.directive';
import { OdometerComponent } from '../../../shared/motion/odometer.component';
import { GaugeComponent } from '../../../shared/ui/gauge.component';
import { LatticeComponent } from '../../../shared/ui/lattice.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { BallotComponent } from './ballot/ballot.component';
@Component({
  selector: 'section.cc-hero',
  imports: [
    BallotComponent,
    GaugeComponent,
    IncenseDirective,
    LatticeComponent,
    OdometerComponent,
    TPipe,
  ],
  templateUrl: './hero.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroComponent {
  protected readonly stats = inject(TurnoutStore);
  protected readonly state = inject(CommandCenterState);
  protected readonly fmt = fmt;
  protected readonly regKnown = computed(
    () => !this.stats.national().unread.includes('registered'),
  );
  protected readonly yet = computed(() => {
    const n = this.stats.national();
    return yetOf(n.registered, n.voted);
  });
  protected readonly introMs = inject(BootFlag).first ? 2200 : 0;
}
