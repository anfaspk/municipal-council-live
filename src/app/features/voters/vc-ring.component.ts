import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../domain/format';
import { listSep } from '../../domain/locale';
import { VtTypesView } from '../../domain/voters/voters-view';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf } from './voters.model';

const R = 42,
  C = 2 * Math.PI * R,
  GAP = 1.4;

@Component({
  selector: 'div[vcRing]',
  imports: [VcTPipe],
  host: { class: 'vc-ring' },
  template: `<svg viewBox="0 0 100 100" role="img" [attr.aria-label]="aria()">
      <circle class="vc-ring-trk" cx="50" cy="50" [attr.r]="r"></circle>
      @for (a of arcs(); track a.id) {
        <circle
          class="vc-arc"
          [class.dim]="lit() !== null && lit() !== a.id"
          cx="50"
          cy="50"
          [attr.r]="r"
          [style.--c]="a.color"
          [attr.stroke-dasharray]="a.len + ' ' + c"
          [attr.stroke-dashoffset]="a.off"
          transform="rotate(-90 50 50)"
        ></circle>
      }
    </svg>
    <div class="vc-ring-in">
      <b [attr.data-fig]="'vc.ring.' + list()">{{ total() }}</b>
      <span>{{ 'vcVotes' | vcT }}</span>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcRingComponent {
  readonly view = input.required<VtTypesView>();
  readonly list = input.required<'work' | 'edu'>();
  readonly lit = input<number | null>(null);

  protected readonly r = R;
  protected readonly c = C.toFixed(2);
  protected readonly total = computed(() => {
    const t = this.view().total;
    return t === null ? '—' : fmt(t);
  });
  protected readonly arcs = computed(() => {
    const v = this.view(),
      whole = v.total ?? 0;
    let at = 0;
    return v.rows.map((x) => {
      const len = whole && x.x ? (C * x.x) / whole : 0,
        arc = {
          id: x.type.id,
          color: colorOf(x.type.id),
          len: Math.max(len - GAP, 0).toFixed(2),
          off: (-at).toFixed(2),
        };
      at += len;
      return arc;
    });
  });
  protected readonly aria = computed(() => {
    const v = this.view();
    return (
      vc('vcRingAria') +
      ': ' +
      v.rows.map((x) => name(x.type) + ' ' + shareOf(x.x, v.total)).join(listSep())
    );
  });
}
