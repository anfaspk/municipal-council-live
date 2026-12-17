import {
  computed,
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TurnoutStore } from '../../../data/turnout.store';
import { ScreenUpdates } from '../../screens/screen-updates';
import { fmt, pct } from '../../../domain/format';
import { PodItem, PodView, podiumView } from './podium.model';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { DigitsPipe } from '../../../shared/ui/format.pipes';

const HEIGHTS = [84, 66, 54];

@Component({
  selector: 'section.cc-podium',
  imports: [TPipe, DigitsPipe],
  templateUrl: './podium.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PodiumComponent {
  private readonly state = inject(CommandCenterState);
  readonly heights = HEIGHTS;
  readonly fmt = fmt;
  readonly pct = pct;
  readonly view = signal<PodView>({ key: 'nat', items: [], lead: 1, gov: null });
  private readonly stats = inject(TurnoutStore);
  private readonly updates = inject(ScreenUpdates);
  protected readonly pods = computed((): (PodItem | undefined)[] => {
    const items = this.view().items;
    return [items[1], items[0], items[2]];
  });

  constructor() {
    effect(() => {
      this.state.side();
      untracked(() => this.render());
    });
    this.updates.podium.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'pull' || e.type === 'resume') this.render();
    });
  }

  render(): void {
    const id = this.state.side(),
      g = id ? this.stats.gov(id) : null;
    this.view.set(podiumView(this.stats.govs(), g));
  }
}
