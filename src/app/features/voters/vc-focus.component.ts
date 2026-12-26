import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { digits, fmt, hourStr, name, pctOf } from '../../domain/format';
import { dirOf } from '../../domain/locale';
import { Voters, VtList } from '../../domain/voters/voters';
import { axisOf, VtSex } from '../../domain/voters/voters-view';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, columnsOf, hoursOf, shareOf, VcCategory, VcGroup } from './voters.model';

@Component({
  selector: 'section[vcFocus]',
  imports: [LiveTextDirective, VcTPipe, GlyphComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-card vc-fo', '[style.--c]': 'color()', 'aria-live': 'polite' },
  template: `@let g = group();
    @let s = sexes();
    <header class="vc-fo-h">
      <span class="vc-fo-sw" aria-hidden="true"></span>
      <div>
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
      <span [mjLive]="'vcFocShare' | vcT: { p: share() }"></span>
    </div>
    <div class="vc-fo-sx">
      <div class="vc-mf" [style.--m]="s.k" aria-hidden="true"><i class="m"></i><i class="f"></i></div>
      <div class="vc-mf-l">
        <span class="m"><span class="vc-g" mjGlyph="m"></span>{{ 'vcMen' | vcT }}<b [mjLive]="s.m"></b><small [mjLive]="s.mp"></small></span>
        <span class="f"><span class="vc-g" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}<b [mjLive]="s.f"></b><small [mjLive]="s.fp"></small></span>
      </div>
      <small class="vc-fo-cmp">{{ 'vcFocCmp' | vcT: { p: s.all } }}</small>
    </div>
    <div class="vc-fo-hrs">
      <p class="vc-fo-t">{{ 'vcFocHrsT' | vcT }}</p>
      @if (cols().length) {
        <div class="vc-plot" dir="ltr">
          <ol class="vc-cols" tabindex="0" [class.has-at]="at() !== null" [attr.aria-label]="'vcHrsAria' | vcT"
            (pointermove)="point($event)" (pointerdown)="point($event)" (pointerleave)="out($event)" (keydown)="key($event)"
            (blur)="at.set(null)">
            @for (c of cols(); track c.h) {
              <li [class.pk]="c.peak" [class.at]="$index === at()" [style.--k]="c.k" [style.--i]="$index" [attr.data-i]="$index">
                <b class="vc-col-v" aria-hidden="true">{{ fmtN(c.n) }}</b>
                <span class="vc-col" aria-hidden="true"></span>
                <span class="vc-col-h" [class.hide]="!c.label">{{ hour(c.h) }}</span>
              </li>
            }
          </ol>
          @if (tip(); as t) {
            <div class="vc-tip vc-ctip" [class.end]="t.end" [style.--x]="t.x" aria-hidden="true">
              <div [attr.dir]="dir()">
                <span class="vc-tip-h"><i></i>{{ t.title }}</span>
                <span class="vc-tip-r">{{ 'vcTipVotes' | vcT }}<b>{{ t.n }}</b></span>
                <span class="vc-tip-n">{{ t.share }}</span>
                @if (t.peak) {
                  <span class="vc-tip-n pk">{{ 'vcPeakT' | vcT }}</span>
                }
                @if (t.note) {
                  <span class="vc-tip-n">{{ t.note }}</span>
                }
              </div>
            </div>
          }
        </div>
        <p class="mj-sr">{{ said() }}</p>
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
  protected readonly at = signal<number | null>(null);
  protected readonly dir = computed(() => dirOf());
  protected readonly tip = computed(() => {
    const cs = this.cols(),
      i = this.at(),
      c = i === null ? undefined : cs[i];
    if (i === null || !c) return null;
    const sum = cs.reduce((t, x) => t + x.n, 0),
      p = pctOf(c.n, sum);
    const after = (i + 0.5) / cs.length <= 0.6;
    return {
      x: after ? (i + 1) / cs.length : i / cs.length,
      end: !after,
      title: vc('vcTipHour', { h: hourStr(c.h) }),
      n: fmt(c.n),
      share: vc('vcTipHourShare', { p }),
      peak: c.peak,
      note: c.h === 8 ? vc('vcPeakNote', { h: hourStr(8) }) : '',
      say: vc('vcTipHourSay', { h: hourStr(c.h), n: fmt(c.n), p }),
    };
  });
  protected readonly said = computed(() => this.tip()?.say ?? '');

  protected point(e: PointerEvent): void {
    const li = (e.target as Element | null)?.closest?.('[data-i]');
    if (li) this.at.set(Number(li.getAttribute('data-i')));
  }
  protected out(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.at.set(null);
  }
  protected key(e: KeyboardEvent): void {
    const n = this.cols().length,
      i = this.at();
    const to =
      e.key === 'ArrowRight'
        ? Math.min(n - 1, (i ?? -1) + 1)
        : e.key === 'ArrowLeft'
          ? Math.max(0, (i ?? n) - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : e.key === 'Escape' && i !== null
                ? null
                : undefined;
    if (to === undefined || !n) return;
    e.preventDefault();
    this.at.set(to);
  }

  protected readonly peak = computed(() => {
    const c = this.cols().find((x) => x.peak);
    return c ? vc('vcFocPeak', { h: hourStr(c.h), n: fmt(c.n) }) : '';
  });
}
