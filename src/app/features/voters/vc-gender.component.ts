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
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, perTen, sexRows, shareOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcGender]',
  imports: [LiveTextDirective, VcTPipe, GlyphComponent],
  host: { class: 'vc-card vc-gen' },
  template: `<header class="vc-ch">
      <h3 class="vc-h">{{ 'vcGenT' | vcT }}</h3>
      <p class="vc-s">{{ 'vcGenS' | vcT }}</p>
    </header>
    <ol class="vc-gen-l">
      @for (r of rows(); track r.id) {
        <li>
          <button type="button" class="vc-gr" [class.on]="r.id === lit()" [attr.aria-pressed]="r.id === lit()" [style.--c]="r.color"
            [style.--i]="$index" [attr.aria-describedby]="r.tip ? 'vc-tip-gr-' + r.id : null" (click)="pick.emit(r.id)">
            <span class="vc-gr-n"><i aria-hidden="true"></i>{{ r.name }}</span>
            <span class="vc-gr-t">
              <span class="m" [class.mute]="sex() === 'f'"><span class="vc-g" mjGlyph="m"></span>{{ 'vcMen' | vcT }}
                <b [mjLive]="r.m"></b><small [mjLive]="r.mp"></small></span>
              <span class="f" [class.mute]="sex() === 'm'"><span class="vc-g" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}
                <b [mjLive]="r.f"></b><small [mjLive]="r.fp"></small></span>
            </span>
            <span class="vc-gr-b" [style.--m]="r.k" aria-hidden="true"><i class="m"></i><i class="f"></i></span>
            @if (r.tip; as t) {
              <span class="vc-tip" [id]="'vc-tip-gr-' + r.id" aria-hidden="true">
                <span class="vc-tip-h"><i></i>{{ r.name }}</span>
                <span class="vc-tip-n">{{ t.ten }}</span>
                <span class="vc-tip-n">{{ t.lead }}</span>
              </span>
            }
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
        tip: this.tip(r.m, r.f, r.mPart),
      };
    }),
  );
  private tip(m: number | null, f: number | null, mPart: number | null) {
    if (m === null || f === null || mPart === null) return null;
    const tm = perTen(mPart),
      d = m - f;
    return {
      ten: vc('vcTipTen', { t: 10, m: tm, f: 10 - tm }),
      lead: d
        ? vc(d > 0 ? 'vcTipMenLead' : 'vcTipWomenLead', { n: fmt(Math.abs(d)) })
        : vc('vcTipSexLevel'),
    };
  }
}
