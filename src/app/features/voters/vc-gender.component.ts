import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../domain/format';
import { VtSex } from '../../domain/voters/voters-view';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { colorOf, sexRows, shareOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcGender]',
  imports: [VcTPipe, GlyphComponent],
  host: { class: 'vc-card vc-gen' },
  template: `<header class="vc-ch">
      <span class="vc-kick">{{ 'vcGenK' | vcT }}</span>
      <h3 class="vc-h">{{ 'vcGenT' | vcT }}</h3>
      <p class="vc-s">{{ 'vcGenS' | vcT }}</p>
    </header>
    <ol class="vc-gen-l">
      @for (r of rows(); track r.id) {
        <li>
          <button type="button" class="vc-gr" [class.on]="r.id === lit()" [attr.aria-pressed]="r.id === lit()" [style.--c]="r.color"
            [style.--i]="$index" (click)="pick.emit(r.id)">
            <span class="vc-gr-n"><i aria-hidden="true"></i>{{ r.name }}</span>
            <span class="vc-gr-t">
              <span class="m" [class.mute]="sex() === 'f'"><span class="vc-g" mjGlyph="m"></span>{{ 'vcMen' | vcT }}
                <b>{{ r.m }}</b><small>{{ r.mp }}</small></span>
              <span class="f" [class.mute]="sex() === 'm'"><span class="vc-g" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}
                <b>{{ r.f }}</b><small>{{ r.fp }}</small></span>
            </span>
            <span class="vc-gr-b" [style.--m]="r.k" aria-hidden="true"><i class="m"></i><i class="f"></i></span>
          </button>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcGenderComponent {
  readonly cat = input.required<VcCategory>();
  readonly sex = input<VtSex>('all');
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly rows = computed(() =>
    sexRows(this.cat()).map((r) => {
      const whole = r.m !== null && r.f !== null ? r.m + r.f : null;
      return {
        id: r.type.id,
        name: name(r.type),
        color: colorOf(r.type.id),
        m: r.m === null ? '—' : fmt(r.m),
        f: r.f === null ? '—' : fmt(r.f),
        mp: shareOf(r.m, whole),
        fp: shareOf(r.f, whole),
        k: r.mPart ?? 0.5,
      };
    }),
  );
}
