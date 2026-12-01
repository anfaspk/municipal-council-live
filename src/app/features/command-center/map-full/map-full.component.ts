import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { turnout } from '../../../domain/stats/turnout';
import { keyOf } from '../../../shared/motion/screen-keys';
import { IconComponent } from '../../../shared/ui/icon.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { MapFocusComponent } from '../map/map-focus.component';
import { OmanMapComponent } from '../map/oman-map.component';
import { GovRailComponent } from '../rail/gov-rail.component';

/** How long each governorate stays selected while playing. */
const STEP_MS = 15000;

/**
 * Full-screen copy of the dashboard map section (`.cc-map`).
 * Kept as its own component (own template + styles) so the full-screen
 * layout can change without touching the dashboard section.
 */
@Component({
  selector: '[ccMapFull]',
  imports: [GovRailComponent, OmanMapComponent, MapFocusComponent, IconComponent, TPipe],
  host: {
    class: 'cc-mapfull',
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'label',
    '(document:keydown)': 'key($event)',
  },
  templateUrl: './map-full.component.html',
  styleUrl: './map-full.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapFullComponent {
  readonly closed = output<void>();
  protected readonly label = t('railTitle');
  protected readonly playing = signal(false);
  private readonly state = inject(CommandCenterState);
  private readonly stats = inject(TurnoutStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private timer?: ReturnType<typeof setTimeout>;
  /** Governorate the player highlighted last. */
  private last: string | null = null;

  constructor() {
    afterNextRender(() =>
      this.host.querySelector<HTMLElement>('.mf-close')?.focus({ preventScroll: true }),
    );
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      if (this.playing() && this.state.hot() === this.last) this.state.setHot(null);
    });
  }

  toggle(): void {
    if (this.playing()) this.pause();
    else this.play();
  }
  private play(): void {
    this.playing.set(true);
    this.last = this.state.hot() ?? this.last;
    this.step();
  }
  private pause(): void {
    this.playing.set(false);
    clearTimeout(this.timer);
  }
  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.step(), STEP_MS);
  }
  /**
   * Hover-highlight the next governorate in the rail's current order (same as
   * pointing at it — nothing is opened), looping at the end. While a
   * governorate is drilled into, the player waits instead of advancing.
   */
  private step(): void {
    if (this.state.pinned()) return this.schedule();
    const ids = this.order();
    if (!ids.length) return this.pause();
    const next = ids[(ids.indexOf(this.last ?? '') + 1) % ids.length]!;
    this.last = next;
    this.state.setHot(next);
    this.schedule();
  }
  private order(): string[] {
    const govs = this.stats.govs().slice();
    if (this.state.sort() === 'order') govs.sort((a, b) => a.apiId - b.apiId);
    else govs.sort((a, b) => turnout(b) - turnout(a));
    return govs.map((g) => g.id);
  }

  key(e: KeyboardEvent): void {
    // Esc first backs out of a drilled governorate (handled by the dashboard),
    // and only closes full screen when nothing is pinned.
    if (keyOf(e) !== 'Escape' || e.defaultPrevented || this.state.pinned()) return;
    e.preventDefault();
    this.closed.emit();
  }
}
