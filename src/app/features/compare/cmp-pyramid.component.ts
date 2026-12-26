import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CmpCode, CmpElection } from '../../domain/compare/compare';
import { fmt, pct } from '../../domain/format';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { ColumnHover } from './cmp-column-hover';
import { CmpTPipe } from './cmp-t.pipe';
import { cmp } from './compare-strings';
import { colorOf, labelOf } from './compare.model';
import { pyramidOf, pyrPick, PyrRow } from './pyramid.model';

/* Voters by age and sex for one election, chosen by the tabs: men toward the start, women toward
   the end, the bands youngest first, each sex's largest band lit. The strip under it shows the
   band under the pointer, a tap or ↑ / ↓, else the register and the votes by sex. */
@Component({
  selector: 'section[cmpPyramid]',
  imports: [LiveTextDirective, CmpTPipe, GlyphComponent],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpPyrT' | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpPyrS' | cmpT }}</p>
      </div>
      <div class="cmp-key">
        <span class="m"><span mjGlyph="m"></span>{{ 'cmpMen' | cmpT }}</span>
        <span class="f"><span mjGlyph="f"></span>{{ 'cmpWomen' | cmpT }}</span>
      </div>
    </header>
    @let on = chosen();
    @if (els().length > 1) {
      <div class="cmp-tabs cmp-ptabs" role="group" [attr.aria-label]="'cmpPyrPick' | cmpT">
        @for (e of els(); track e.code) {
          <button type="button" [style.--c]="color(e)" [attr.aria-pressed]="on?.code === e.code" [disabled]="!e.has" (click)="pick(e.code)"><i></i>{{ label(e) }}</button>
        }
      </div>
    }
    @if (on && view(); as p) {
      @if (p.has) {
        @let i = hover.at();
        <ol
          class="cmp-pyr"
          tabindex="0"
          [class.hov]="i !== null"
          [attr.aria-label]="'cmpPyrAria' | cmpT: { y: label(on) }"
          (pointerleave)="hover.leave($event)"
          (blur)="hover.at.set(null)"
          (keydown)="hover.key($event, p.rows.length, 'y')"
        >
          @for (r of p.rows; track r.band; let ri = $index) {
            <li class="cmp-prow" [class.on]="i === ri" [style.--i]="ri" (pointerenter)="hover.enter(ri)" (pointerdown)="hover.enter(ri)">
              <span class="cmp-pside m" [class.top]="r.m.top" [style.--k]="r.m.k"><i></i><b [mjLive]="count(r.m.n)"></b></span>
              <span class="cmp-pband">{{ name(r) }}</span>
              <span class="cmp-pside f" [class.top]="r.f.top" [style.--k]="r.f.k"><i></i><b [mjLive]="count(r.f.n)"></b></span>
            </li>
          }
        </ol>
        <div class="cmp-pdet" aria-live="polite">
          @if (i !== null && p.rows[i]; as r) {
            <b class="cmp-pdt">{{ 'cmpAgeBand' | cmpT: { n: name(r) } }}</b>
            <span class="m"><span mjGlyph="m"></span><em>{{ count(r.m.n) }}</em><small>{{ show(r.m.share) }}</small></span>
            <span class="f"><span mjGlyph="f"></span><em>{{ count(r.f.n) }}</em><small>{{ show(r.f.share) }}</small></span>
            @if (r.womenShare !== null) {
              <small class="cmp-pnote">{{ 'cmpPyrWomen' | cmpT: { p: show(r.womenShare) } }}</small>
            }
          } @else {
            <b class="cmp-pdt">{{ 'cmpRegistered' | cmpT }}</b>
            <span class="m"><span mjGlyph="m"></span><em>{{ count(p.reg.m) }}</em><small>{{ show(p.regShare.m) }}</small></span>
            <span class="f"><span mjGlyph="f"></span><em>{{ count(p.reg.f) }}</em><small>{{ show(p.regShare.f) }}</small></span>
            <b class="cmp-pdt">{{ 'cmpVoted' | cmpT }}</b>
            <span class="m"><span mjGlyph="m"></span><em>{{ count(p.v.m) }}</em><small>{{ show(p.turnout.m) }}</small></span>
            <span class="f"><span mjGlyph="f"></span><em>{{ count(p.v.f) }}</em><small>{{ show(p.turnout.f) }}</small></span>
            <small class="cmp-pnote">{{ 'cmpPyrHint' | cmpT }}</small>
          }
        </div>
      } @else {
        <p class="cmp-empty">{{ 'cmpNoVote' | cmpT }}</p>
      }
    } @else {
      <p class="cmp-empty">{{ 'cmpNoData' | cmpT }}</p>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpPyramidComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly hover = new ColumnHover();
  private readonly picked = signal<CmpCode | null>(null);
  protected readonly chosen = computed(() => pyrPick(this.els(), this.picked()));
  protected readonly view = computed(() => {
    const e = this.chosen();
    return e ? pyramidOf(e) : null;
  });

  protected pick(code: CmpCode): void {
    this.picked.set(code);
    this.hover.at.set(null);
  }
  protected label(e: CmpElection): string {
    return labelOf(e);
  }
  protected color(e: CmpElection): string {
    return colorOf(e.code);
  }
  protected name(r: PyrRow): string {
    return r.over ? cmp('cmpAgeOver', { n: r.label }) : r.label;
  }
  protected count(n: number): string {
    return fmt(n);
  }
  protected show(v: number | null): string {
    return v === null ? '—' : pct(v);
  }
}
