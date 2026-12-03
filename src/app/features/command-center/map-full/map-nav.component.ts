import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { DigitsPipe, FmtPipe, PctPipe } from '../../../shared/ui/format.pipes';
import { SegComponent } from '../../../shared/ui/seg.component';
import { TPipe } from '../../../shared/ui/t.pipe';
import { CommandCenterState } from '../command-center.state';
import { navRows, NavSort } from './map-full.model';

/** The full-screen map's navigator: every governorate, ranked; a row drives the map's choice. */
@Component({
  selector: 'aside[mfNav]',
  imports: [DigitsPipe, FmtPipe, PctPipe, SegComponent, TPipe],
  host: { class: 'mf-nav mj-glass', '[attr.aria-label]': 'label' },
  templateUrl: './map-nav.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapNavComponent {
  protected readonly state = inject(CommandCenterState);
  private readonly stats = inject(TurnoutStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly label = t('railTitle');
  protected readonly sorts = [
    { v: 'turnout', label: t('mfByTurnout') },
    { v: 'name', label: t('mfAZ') },
  ];
  protected readonly sort = signal<NavSort>('turnout');
  protected readonly rows = computed(() =>
    navRows(this.stats.ranked(), (id) => this.stats.rankOf(id), this.sort()),
  );
  protected readonly at = computed(() => {
    const id = this.state.focus();
    return this.rows().findIndex((r) => r.id === id);
  });
  /* the highlight fades where it stood instead of running back to the first row */
  protected readonly lastAt = linkedSignal<number, number>({
    source: this.at,
    computation: (at, was) => (at >= 0 ? at : (was?.value ?? 0)),
  });
  private order = new Map<string, number>();
  private places = new Map<string, number>();

  constructor() {
    /* rows that change place glide there (a sort, or a poll that moves the ranking) */
    afterRenderEffect(() => {
      const rows = this.rows(),
        moved = rows.some((r, i) => this.order.get(r.id) !== i),
        was = this.places,
        glide = moved && was.size > 0 && !reducedMotion();
      if (!moved) return;
      if (was.size) this.host.classList.add('mf-set');
      this.order = new Map(rows.map((r, i) => [r.id, i]));
      const nodes = this.nodes();
      this.places = new Map(nodes.map((n) => [n.dataset['id']!, n.offsetTop]));
      if (!glide) return;
      nodes.forEach((n) => {
        const id = n.dataset['id']!,
          from = was.get(id),
          to = this.places.get(id)!;
        if (from !== undefined && from !== to)
          n.animate([{ transform: `translateY(${from - to}px)` }, { transform: 'none' }], {
            duration: 600,
            easing: 'cubic-bezier(.16,1,.3,1)',
          });
      });
    });
  }

  private nodes(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>('.mf-row'));
  }
  protected setSort(v: string): void {
    this.sort.set(v === 'name' ? 'name' : 'turnout');
  }
  /* while a governorate is open the map is inside it: pointing at another changes nothing */
  protected over(id: string): void {
    if (!this.state.pinned()) this.state.setHot(id);
  }
  protected out(): void {
    if (!this.state.pinned()) this.state.setHot(null);
  }
  protected pick(id: string): void {
    if (this.state.pinned() === id) this.state.close();
    else this.state.open(id);
  }
  protected key(e: KeyboardEvent, id: string): void {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.pick(id);
      return;
    }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const all = this.nodes(),
      to = all[all.indexOf(e.currentTarget as HTMLElement) + step];
    if (!to) return;
    e.preventDefault();
    to.focus();
  }
}
