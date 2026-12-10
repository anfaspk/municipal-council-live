import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { name } from '../../domain/format';
import { listSep } from '../../domain/locale';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf, slicesOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcShare]',
  imports: [VcTPipe],
  host: { class: 'vc-card vc-shr', '[class.has-lit]': 'lit() !== null' },
  template: `<header class="vc-ch">
      <span class="vc-kick">{{ 'vcShrK' | vcT }}</span>
      <h3 class="vc-h">{{ 'vcShrT' | vcT }}</h3>
      <p class="vc-s">{{ 'vcShrS' | vcT }}</p>
    </header>
    <div class="vc-shr-b">
      <div class="vc-donut" role="img" [attr.aria-label]="aria()">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="vc-donut-t" cx="60" cy="60" r="48" pathLength="100" />
          @for (s of slices(); track s.id) {
            <circle class="vc-slice" [class.on]="s.id === lit()" cx="60" cy="60" r="48" pathLength="100"
              [style.--c]="s.color" [style.--a]="s.a" [style.--l]="s.l" [style.--i]="$index" />
          }
        </svg>
        @if (center(); as c) {
          <div class="vc-donut-c" [style.--c]="c.color">
            <b>{{ c.share }}</b>
            <span>{{ c.name }}</span>
          </div>
        }
      </div>
      <ul class="vc-shr-k">
        @for (p of parts(); track p.id) {
          <li>
            <button type="button" [class.on]="p.id === lit()" [attr.aria-pressed]="p.id === lit()" [style.--c]="p.color" (click)="pick.emit(p.id)">
              <i aria-hidden="true"></i>
              <span>{{ p.name }}</span>
              <b>{{ p.share }}</b>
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
    }));
  });
  protected readonly center = computed(() => {
    const p = this.parts().find((x) => x.id === this.focus());
    return p ?? null;
  });
  protected readonly aria = computed(() =>
    vc('vcShrAria', {
      list: this.parts()
        .map((p) => vc('vcShrItem', { g: p.name, p: p.share }))
        .join(listSep()),
    }),
  );
}
