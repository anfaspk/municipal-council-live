import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { digits, fmt, hourStr, name } from '../../domain/format';
import { Voters, VtList } from '../../domain/voters/voters';
import { axisOf, VtSex } from '../../domain/voters/voters-view';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, columnsOf, hoursOf, shareOf, VcCategory, VcGroup } from './voters.model';

@Component({
  selector: 'section[vcFocus]',
  imports: [VcTPipe, GlyphComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-card vc-fo', '[style.--c]': 'color()', 'aria-live': 'polite' },
  template: `@let g = group();
    @let s = sexes();
    <header class="vc-fo-h">
      <span class="vc-fo-sw" aria-hidden="true"></span>
      <div>
        <span class="vc-kick">{{ 'vcFocK' | vcT }}</span>
        <h3 class="vc-fo-n" data-fig="vc.focus">{{ label() }}</h3>
      </div>
      <span class="vc-fo-rk">{{ 'vcFocRank' | vcT: { r: rank(), n: count() } }}</span>
    </header>
    <div class="vc-fo-big">
      @if (g.x !== null) {
        <b [mjCountUp]="g.x" [countDuration]="700"></b>
      } @else {
        <b>—</b>
      }
      <span>{{ 'vcFocShare' | vcT: { p: share() } }}</span>
    </div>
    <div class="vc-fo-sx">
      <div class="vc-mf" [style.--m]="s.k" aria-hidden="true"><i class="m"></i><i class="f"></i></div>
      <div class="vc-mf-l">
        <span class="m"><span class="vc-g" mjGlyph="m"></span>{{ 'vcMen' | vcT }}<b>{{ s.m }}</b><small>{{ s.mp }}</small></span>
        <span class="f"><span class="vc-g" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}<b>{{ s.f }}</b><small>{{ s.fp }}</small></span>
      </div>
      <small class="vc-fo-cmp">{{ 'vcFocCmp' | vcT: { p: s.all } }}</small>
    </div>
    <div class="vc-fo-hrs">
      <p class="vc-fo-t">{{ 'vcFocHrsT' | vcT }}</p>
      @if (cols().length) {
        <ol class="vc-cols" dir="ltr">
          @for (c of cols(); track c.h) {
            <li [class.pk]="c.peak" [style.--k]="c.k" [style.--i]="$index">
              <b class="vc-col-v" [attr.aria-hidden]="!c.peak">{{ fmtN(c.n) }}</b>
              <span class="vc-col" aria-hidden="true"></span>
              <span class="vc-col-h" [class.hide]="!c.label">{{ hour(c.h) }}</span>
            </li>
          }
        </ol>
        @if (peak(); as p) {
          <p class="vc-fo-say">{{ p }}</p>
        }
      } @else {
        <p class="vc-fo-say">{{ 'vcNoHours' | vcT }}</p>
      }
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcFocusComponent {
  readonly data = input.required<Voters>();
  readonly list = input.required<VtList>();
  readonly sex = input<VtSex>('all');
  readonly cat = input.required<VcCategory>();
  readonly group = input.required<VcGroup>();

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected readonly fmtN = fmt;
  protected readonly hour = (h: number) => hourStr(h);
  protected readonly color = computed(() => colorOf(this.group().type.id));
  protected readonly label = computed(() => name(this.group().type));
  protected readonly rank = computed(() => digits(this.group().rank));
  protected readonly count = computed(() => digits(this.cat().groups.length));
  protected readonly share = computed(() => shareOf(this.group().x, this.cat().total));
  protected readonly sexes = computed(() => {
    const g = this.group(),
      t = this.data().total,
      whole = g.m !== null && g.f !== null ? g.m + g.f : null,
      all = t.m !== null && t.f !== null ? t.m + t.f : null;
    return {
      k: whole ? g.m! / whole : 0.5,
      m: g.m === null ? '—' : fmt(g.m),
      f: g.f === null ? '—' : fmt(g.f),
      mp: shareOf(g.m, whole),
      fp: shareOf(g.f, whole),
      all: shareOf(t.f, all),
    };
  });
  protected readonly cols = computed(() => {
    const d = this.data();
    return columnsOf(axisOf(d), hoursOf(d, this.list(), this.sex(), this.group().type.id));
  });
  protected readonly peak = computed(() => {
    const c = this.cols().find((x) => x.peak);
    return c ? vc('vcFocPeak', { h: hourStr(c.h), n: fmt(c.n) }) : '';
  });
}
