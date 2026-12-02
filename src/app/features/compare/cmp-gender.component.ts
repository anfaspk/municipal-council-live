import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { pct, pts } from '../../domain/format';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { ColumnHover, tipSide } from './cmp-column-hover';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { genderRows } from './compare.model';

/* Turnout by sex: a pair of columns (men, women) per election on one turnout axis; the group
   under the pointer, a tap or the arrow keys is lit and its figures shown in a tip. */
@Component({
  selector: 'section[cmpGender]',
  imports: [CmpTPipe, GlyphComponent],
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
    @let g = view();
    @let i = hover.at();
    <div class="cmp-plot cmp-cplot" [style.--n]="g.rows.length">
      @for (t of g.ticks; track $index) {
        <span class="cmp-yl" [style.--y]="t.f">{{ t.text }}</span>
      }
      <div
        class="cmp-pbox cmp-cbox"
        tabindex="0"
        role="img"
        [class.hov]="i !== null"
        [attr.aria-label]="'cmpGenderAria' | cmpT"
        (pointerleave)="hover.leave($event)"
        (blur)="hover.at.set(null)"
        (keydown)="hover.key($event, g.rows.length)"
      >
        @for (t of g.ticks; track $index) {
          <i class="cmp-cgl" [style.--y]="t.f"></i>
        }
        @for (r of g.rows; track r.code; let ri = $index) {
          <div class="cmp-cg" [class.on]="i === ri" (pointerenter)="hover.enter(ri)" (pointerdown)="hover.enter(ri)">
            <span class="cmp-cb m" [style.--k]="r.menK" [style.--i]="ri"><i></i></span>
            <span class="cmp-cb f" [style.--k]="r.womenK" [style.--i]="ri"><i></i></span>
          </div>
        }
        @if (tip(); as tp) {
          <div class="cmp-tip cmp-ctip" [class.before]="!tp.after" [style.--a]="tp.a" aria-hidden="true">
            <b>{{ tp.title }}</b>
            @if (tp.has) {
              <span class="m"><i></i>{{ 'cmpMen' | cmpT }}<em>{{ tp.men }}</em></span>
              <span class="f"><i></i>{{ 'cmpWomen' | cmpT }}<em>{{ tp.women }}</em></span>
              @for (n of tp.notes; track $index) {
                <small>{{ n }}</small>
              }
            } @else {
              <small>{{ 'cmpNoData' | cmpT }}</small>
            }
          </div>
        }
      </div>
      <div class="cmp-cxls" aria-hidden="true">
        @for (r of g.rows; track r.code; let ri = $index) {
          <span class="cmp-cxl" [class.on]="i === ri" [style.--c]="r.color"><i></i>{{ r.label }}</span>
        }
      </div>
    </div>
    <p class="mj-sr" aria-live="polite">{{ said() }}</p>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpGenderComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly hover = new ColumnHover();
  protected readonly view = computed(() => genderRows(this.els()));

  protected readonly tip = computed(() => {
    const rows = this.view().rows,
      i = this.hover.at();
    const r = i === null ? undefined : rows[i];
    if (!r || i === null) return null;
    const notes: string[] = [];
    if (r.gap !== null) notes.push(cmp('cmpGap', { p: pts(r.gap) }));
    if (r.womenShare !== null) notes.push(cmp('cmpWomenShare', { p: pct(r.womenShare) }));
    return {
      ...tipSide(i, rows.length),
      title: r.label,
      has: r.has,
      men: show(r.men),
      women: show(r.women),
      notes,
    };
  });
  protected readonly said = computed(() => {
    const t = this.tip();
    if (!t) return '';
    if (!t.has) return t.title + ': ' + cmp('cmpNoData');
    return [
      t.title,
      cmp('cmpMen') + ' ' + t.men,
      cmp('cmpWomen') + ' ' + t.women,
      ...t.notes,
    ].join(' · ');
  });
}

const show = (v: number | null): string => (v === null ? '—' : pct(v));
