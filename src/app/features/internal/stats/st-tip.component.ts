import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { dirOf } from '../../../domain/locale';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { DsTip } from './ds-tips';

@Component({
  selector: 'div[stTip]',
  imports: [GlyphComponent],
  host: { class: 'st-tip', 'aria-hidden': 'true' },
  template: `@let t = tip();
    <div class="in" [attr.dir]="dir">
    <h4>{{ t.title }}</h4>
    <p class="sub">{{ t.sub }}</p>
    @for (l of t.lines; track l.label) {
      <div class="ln" [class.lead]="l.lead" [class]="l.sex ?? ''">
        @if (l.sex) {
          <span [mjGlyph]="l.sex"></span>
        }
        <span class="l">{{ l.label }}</span><b class="mj-num">{{ l.value }}</b>
      </div>
    }
    @if (t.parts.length) {
      <ul class="parts">
        @for (p of t.parts; track p.id) {
          <li>
            <span class="l">{{ p.name }}</span><b class="mj-num">{{ p.value }}</b
            ><small class="mj-num">{{ p.share }}</small>
            <i [style.--k]="p.k"></i>
          </li>
        }
      </ul>
    }
    @if (t.note) {
      <p class="note">{{ t.note }}</p>
    }
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StTipComponent {
  readonly tip = input.required<DsTip>();
  protected readonly dir = dirOf();
}
