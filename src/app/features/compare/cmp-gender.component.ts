import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { pct, pts } from '../../domain/format';
import { DigitsPipe } from '../../shared/ui/format.pipes';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { CmpTPipe } from './cmp-t.pipe';
import { genderRows } from './compare.model';

@Component({
  selector: 'section[cmpGender]',
  imports: [CmpTPipe, DigitsPipe, GlyphComponent],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpGenderT' | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpGenderS' | cmpT }}</p>
      </div>
      <div class="cmp-key">
        <span class="m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }}</span>
        <span class="f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }}</span>
      </div>
    </header>
    <ol class="cmp-gnd">
      @for (r of g().rows; track r.code; let i = $index) {
        <li [style.--c]="r.color" [style.--i]="i" [class.none]="!r.has">
          <span class="cmp-gy"><i></i>{{ r.year | digits }}</span>
          @if (r.has) {
            <div class="cmp-gbars">
              <div class="cmp-gb m" [attr.aria-label]="('cmpMen' | cmpT) + ' ' + show(r.men)" role="img">
                <span class="cmp-gt"><i [style.--k]="r.menK"></i></span><b>{{ show(r.men) }}</b>
              </div>
              <div class="cmp-gb f" [attr.aria-label]="('cmpWomen' | cmpT) + ' ' + show(r.women)" role="img">
                <span class="cmp-gt"><i [style.--k]="r.womenK"></i></span><b>{{ show(r.women) }}</b>
              </div>
            </div>
            <div class="cmp-gmeta">
              @if (r.gap !== null) {
                <span class="cmp-gap-pill">{{ 'cmpGap' | cmpT: { p: gapText(r.gap) } }}</span>
              }
              @if (r.womenShare !== null) {
                <span>{{ 'cmpWomenShare' | cmpT: { p: pctText(r.womenShare) } }}</span>
              }
            </div>
          } @else {
            <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
          }
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpGenderComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly g = computed(() => genderRows(this.els()));
  protected show(v: number | null): string {
    return v === null ? '—' : pct(v);
  }
  protected pctText(v: number): string {
    return pct(v);
  }
  protected gapText(v: number): string {
    return pts(v);
  }
}
