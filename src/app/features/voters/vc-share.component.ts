import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../domain/format';
import { listSep } from '../../domain/locale';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf, sliceAt, slicesOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcShare]',
  imports: [LiveTextDirective, VcTPipe],
  host: {
    class: 'vc-card vc-shr',
    '[class.has-lit]': 'lit() !== null && over() === null',
    '[class.has-hov]': 'over() !== null',
  },
  template: `<header class="vc-ch">
      <h3 class="vc-h">{{ 'vcShrT' | vcT }}</h3>
      <p class="vc-s">{{ 'vcShrS' | vcT }}</p>
    </header>
    <div class="vc-shr-b">
      <div class="vc-donut" role="img" [class.hov]="over() !== null" [attr.aria-label]="aria()" (pointermove)="point($event)"
        (pointerdown)="point($event)" (pointerleave)="over.set(null)" (pointerup)="press()">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="vc-donut-t" cx="60" cy="60" r="48" pathLength="100" />
          @for (s of slices(); track s.id) {
            <circle class="vc-slice" [class.on]="s.id === lit()" [class.hov]="s.id === over()" cx="60" cy="60" r="48" pathLength="100"
              [style.--c]="s.color" [style.--a]="s.a" [style.--l]="s.l" [style.--i]="$index" />
          }
        </svg>
        @if (center(); as c) {
          <div class="vc-donut-c" [style.--c]="c.color">
            <b>{{ c.share }}</b>
            <span>{{ c.name }}</span>
            @if (c.votes) {
              <small>{{ c.votes }}</small>
            }
          </div>
        }
      </div>
      <ul class="vc-shr-k">
        @for (p of parts(); track p.id) {
          <li>
            <button type="button" [class.on]="p.id === lit()" [class.hov]="p.id === over()" [attr.aria-pressed]="p.id === lit()"
              [style.--c]="p.color" (click)="pick.emit(p.id)" (pointerenter)="hover($event, p.id)" (pointerleave)="hover($event, null)"
              (focus)="over.set(p.id)" (blur)="over.set(null)">
              <i aria-hidden="true"></i>
              <span>{{ p.name }}</span>
              <b [mjLive]="p.share"></b>
            </button>
          </li>
        }
      </ul>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcShareComponent {
  readonly cat = input.required<VcCategory>();
  readonly lit = input<number | null>(null);
  readonly focus = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly slices = computed(() =>
    slicesOf(this.cat()).map((s) => ({ ...s, color: colorOf(s.id) })),
  );
  protected readonly parts = computed(() => {
    const c = this.cat();
    return c.groups.map((g) => ({
      id: g.type.id,
      name: name(g.type),
      share: shareOf(g.x, c.total),
      color: colorOf(g.type.id),
      votes: g.x === null ? '' : vc('vcShrVotes', { n: fmt(g.x) }),
    }));
  });
  protected readonly over = signal<number | null>(null);
  protected readonly center = computed(() => {
    const id = this.over() ?? this.focus();
    return this.parts().find((x) => x.id === id) ?? null;
  });
  protected readonly aria = computed(() =>
    vc('vcShrAria', {
      list: this.parts()
        .map((p) => vc('vcShrItem', { g: p.name, p: p.share }))
        .join(listSep()),
    }),
  );

  protected point(e: PointerEvent): void {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    this.over.set(sliceAt(this.slices(), x, y));
  }
  protected press(): void {
    const id = this.over();
    if (id !== null) this.pick.emit(id);
  }
  protected hover(e: PointerEvent, id: number | null): void {
    if (e.pointerType === 'mouse' || id === null) this.over.set(id);
  }
}
