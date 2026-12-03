import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../domain/format';
import { VtTypesView } from '../../domain/voters/voters-view';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { colorOf, shareOf } from './voters.model';

@Component({
  selector: 'div[vcSplit]',
  imports: [GlyphComponent, VcTPipe],
  host: { class: 'vc-split-b' },
  template: `<div class="vc-sp-head" aria-hidden="true">
      <span class="m"><span mjGlyph="m"></span>{{ 'vcMen' | vcT }}</span>
      <span class="f">{{ 'vcWomen' | vcT }}<span mjGlyph="f"></span></span>
    </div>
    <ol class="vc-split">
      @for (r of rows(); track r.id) {
        <li class="vc-sp" [class.dim]="lit() !== null && lit() !== r.id" [style.--m]="r.k">
          <button type="button" class="vc-sp-btn" [attr.aria-pressed]="r.id === lit()" (click)="pick.emit(r.id)">
            <span class="vc-sp-n"><i [style.--c]="r.color"></i>{{ r.name }}</span>
            <span class="vc-sp-m"
              ><b>{{ r.mp }}</b><small>{{ r.mn }}</small></span
            >
            <span class="vc-sp-bar" aria-hidden="true"><i class="m"></i><i class="f"></i></span>
            <span class="vc-sp-f"
              ><b>{{ r.fp }}</b><small>{{ r.fn }}</small></span
            >
          </button>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcSplitComponent {
  readonly view = input.required<VtTypesView>();
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly rows = computed(() =>
    this.view().rows.map((r) => {
      const whole = r.m !== null && r.f !== null ? r.m + r.f : null;
      return {
        id: r.type.id,
        name: name(r.type),
        color: colorOf(r.type.id),
        k: whole ? r.m! / whole : 0.5,
        mp: shareOf(r.m, whole),
        fp: shareOf(r.f, whole),
        mn: r.m === null ? '—' : fmt(r.m),
        fn: r.f === null ? '—' : fmt(r.f),
      };
    }),
  );
}
