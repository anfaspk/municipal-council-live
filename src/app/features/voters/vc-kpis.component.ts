import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { hourStr, name } from '../../domain/format';
import { stampOf } from '../../domain/stats/stamp';
import { VtKpis, VtRange, VtSex } from '../../domain/voters/voters-view';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf } from './voters.model';

@Component({
  selector: 'section[vcKpis]',
  imports: [VcTPipe, GlyphComponent, IconComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-kpis' },
  template: `@let s = split();
    <article class="mj-glass vc-met main" [style.--i]="0">
      <header class="vc-met-h">
        <span class="vc-met-ic" aria-hidden="true"><svg [mjIcon]="'ballot'"></svg></span>
        <em>{{ (sex() === 'm' ? 'vcTotalM' : sex() === 'f' ? 'vcTotalF' : 'vcTotalAll') | vcT }}</em>
        <span class="vc-met-when">{{ when() }}</span>
      </header>
      @if (k().total !== null) {
        <b class="vc-met-v" data-fig="vc.total" [mjCountUp]="k().total!" [countDuration]="900"></b>
      } @else {
        <b class="vc-met-v" data-fig="vc.total">—</b>
      }
      <div class="vc-met-split" aria-hidden="true" [style.--m]="s.k">
        <i class="m"></i><i class="f"></i>
      </div>
      <div class="vc-met-sx">
        <span class="m"><span class="vc-met-g" mjGlyph="m"></span>{{ s.m }}</span>
        <span class="f">{{ s.f }}<span class="vc-met-g" mjGlyph="f"></span></span>
      </div>
    </article>
    @for (x of sexes(); track x.key; let i = $index) {
      <article class="mj-glass vc-met sx" [class.m]="x.key === 'm'" [class.f]="x.key === 'f'" [class.mute]="x.mute" [style.--i]="i + 1">
        <header class="vc-met-h">
          <span class="vc-met-ic g" aria-hidden="true"><span class="vc-met-g" [mjGlyph]="x.key"></span></span>
          <em>{{ x.label | vcT }}</em>
        </header>
        @if (x.n !== null) {
          <b class="vc-met-v" [attr.data-fig]="'vc.' + x.key" [mjCountUp]="x.n" [countDuration]="900"></b>
        } @else {
          <b class="vc-met-v" [attr.data-fig]="'vc.' + x.key">—</b>
        }
        <span class="vc-met-bar" aria-hidden="true"><i [style.--k]="x.k"></i></span>
        <small>{{ 'vcOfVoters' | vcT: { p: x.share } }}</small>
      </article>
    }
    @for (top of tops(); track top.key; let i = $index) {
      <article class="mj-glass vc-met top" [style.--c]="top.color" [style.--i]="i + 3">
        <header class="vc-met-h">
          <span class="vc-met-ic" aria-hidden="true"><svg [mjIcon]="top.icon"></svg></span>
          <em>{{ top.key | vcT }}</em>
        </header>
        @if (top.row; as r) {
          <b class="vc-met-t" [attr.data-fig]="top.fig">{{ label(r.type) }}</b>
          <span class="vc-met-bar" aria-hidden="true"><i [style.--k]="top.k"></i></span>
          <small>{{ 'vcOfVotes' | vcT: { p: top.share } }}</small>
        } @else {
          <b class="vc-met-t" [attr.data-fig]="top.fig">—</b>
        }
      </article>
    }
    <article class="mj-glass vc-met pk" [style.--i]="5" [attr.title]="peakNote()">
      <header class="vc-met-h">
        <span class="vc-met-ic" aria-hidden="true"><svg [mjIcon]="'trend'"></svg></span>
        <em>{{ 'vcPeak' | vcT }}</em>
      </header>
      <b class="vc-met-v" data-fig="vc.peak">{{ peak() }}</b>
      @if (peakNote(); as n) {
        <small class="vc-met-n"><i aria-hidden="true">i</i>{{ n }}</small>
      }
      @if (stamp(); as t) {
        <small>{{ 'vcLastVote' | vcT: { t } }}</small>
      }
    </article>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcKpisComponent {
  readonly k = input.required<VtKpis>();
  readonly sex = input<VtSex>('all');
  readonly range = input<VtRange | null>(null);
  readonly lastVote = input('');

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected label = name;
  protected readonly when = computed(() => {
    const r = this.range();
    return r ? vc('vcFromTo', { a: hourStr(r.from), b: hourStr(r.to + 1) }) : vc('vcSoFar');
  });
  protected readonly split = computed(() => {
    const k = this.k(),
      whole = k.m !== null && k.f !== null ? k.m + k.f : null;
    return {
      k: whole ? k.m! / whole : 0.5,
      m: shareOf(k.m, whole),
      f: shareOf(k.f, whole),
    };
  });
  protected readonly sexes = computed(() => {
    const k = this.k(),
      s = this.sex();
    const one = (key: 'm' | 'f', n: number | null) => ({
      key,
      n,
      label: key === 'm' ? 'vcMen' : 'vcWomen',
      mute: s !== 'all' && s !== key,
      k: n !== null && k.all ? n / k.all : 0,
      share: shareOf(n, k.all),
    });
    return [one('m', k.m), one('f', k.f)];
  });
  protected readonly tops = computed(() => {
    const k = this.k();
    const one = (
      key: string,
      icon: 'badge' | 'layers',
      row: VtKpis['work'],
      whole: number | null,
      fig: string,
    ) => ({
      key,
      icon,
      row,
      fig,
      color: row ? colorOf(row.type.id) : 'var(--gold)',
      k: row?.x && whole ? row.x / whole : 0,
      share: shareOf(row?.x ?? null, whole),
    });
    return [
      one('vcTopWork', 'badge', k.work, k.workTotal, 'vc.top.work'),
      one('vcTopEdu', 'layers', k.edu, k.eduTotal, 'vc.top.edu'),
    ];
  });
  protected readonly peak = computed(() => {
    const p = this.k().peak;
    return p === null ? '—' : hourStr(p);
  });
  protected readonly peakNote = computed(() =>
    this.k().peak === 8 ? vc('vcPeakNote', { h: hourStr(8) }) : null,
  );
  protected readonly stamp = computed(() => stampOf(this.lastVote()));
}
