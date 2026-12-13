import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, hourStr, name, shape } from '../../domain/format';
import { stampOf } from '../../domain/stats/stamp';
import { Voters } from '../../domain/voters/voters';
import { pickSex, VtSex } from '../../domain/voters/voters-view';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf, smallestOf, VcCategory, VcGroup } from './voters.model';

@Component({
  selector: 'section[vcSummary]',
  imports: [VcTPipe, GlyphComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-sum' },
  template: `<article class="vc-fact total" [style.--i]="0">
      <em class="vc-fact-k">{{ totalKey() | vcT }}</em>
      @if (cat().total !== null) {
        <b class="vc-fact-v" data-fig="vc.total" [mjCountUp]="cat().total!" [countDuration]="900"></b>
      } @else {
        <b class="vc-fact-v" data-fig="vc.total">—</b>
      }
      <div class="vc-mf" [style.--m]="sexes().k" aria-hidden="true"><i class="m"></i><i class="f"></i></div>
      <div class="vc-mf-l">
        <span class="m" [class.mute]="sex() === 'f'"><span class="vc-g" mjGlyph="m"></span>{{ 'vcMen' | vcT }}
          <b data-fig="vc.m">{{ sexes().m }}</b><small>{{ sexes().mp }}</small></span>
        <span class="f" [class.mute]="sex() === 'm'"><span class="vc-g" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}
          <b data-fig="vc.f">{{ sexes().f }}</b><small>{{ sexes().fp }}</small></span>
      </div>
      @if (stamp(); as t) {
        <small class="vc-fact-n">{{ 'vcLastVote' | vcT: { t } }}</small>
      }
    </article>
    @if (top(); as g) {
      <article class="vc-fact top" [style.--c]="color(g)" [style.--i]="1">
        <em class="vc-fact-k">{{ 'vcTopT' | vcT }}</em>
        <b class="vc-fact-t" data-fig="vc.top">{{ label(g) }}</b>
        <span class="vc-fact-p">{{ 'vcOfVoters' | vcT: { p: share(g) } }}</span>
        <small class="vc-fact-n">{{ 'vcPerTen' | vcT: { n: tens(g), t: 10 } }}</small>
        <span class="vc-fact-bar" aria-hidden="true"><i [style.--k]="g.part ?? 0"></i></span>
      </article>
    }
    @if (low(); as g) {
      <article class="vc-fact low" [style.--c]="color(g)" [style.--i]="2">
        <em class="vc-fact-k">{{ 'vcLowT' | vcT }}</em>
        <b class="vc-fact-t" data-fig="vc.low">{{ label(g) }}</b>
        <span class="vc-fact-p">{{ 'vcOfVoters' | vcT: { p: share(g) } }}</span>
        <span class="vc-fact-bar" aria-hidden="true"><i [style.--k]="g.part ?? 0"></i></span>
      </article>
    }
    <article class="vc-fact peak" [style.--i]="3" [attr.title]="peak().note">
      <em class="vc-fact-k">{{ 'vcPeakT' | vcT }}</em>
      <b class="vc-fact-v" data-fig="vc.peak">{{ peak().at }}</b>
      @if (peak().n; as n) {
        <small class="vc-fact-n">{{ 'vcPeakSay' | vcT: { n: fmtN(n) } }}</small>
      }
      @if (peak().note; as n) {
        <small class="vc-fact-n note">{{ n }}</small>
      }
    </article>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcSummaryComponent {
  readonly data = input.required<Voters>();
  readonly cat = input.required<VcCategory>();
  readonly sex = input<VtSex>('all');

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected readonly color = (g: VcGroup) => colorOf(g.type.id);
  protected readonly fmtN = fmt;
  protected readonly label = (g: VcGroup) => name(g.type);
  protected readonly share = (g: VcGroup) => shareOf(g.x, this.cat().total);
  protected readonly tens = (g: VcGroup) => Math.max(1, Math.round((g.part ?? 0) * 10));

  protected readonly totalKey = computed(() =>
    this.sex() === 'm' ? 'vcTotalM' : this.sex() === 'f' ? 'vcTotalF' : 'vcTotal',
  );
  protected readonly sexes = computed(() => {
    const t = this.data().total,
      whole = t.m !== null && t.f !== null ? t.m + t.f : null;
    return {
      k: whole ? t.m! / whole : 0.5,
      m: t.m === null ? '—' : fmt(t.m),
      f: t.f === null ? '—' : fmt(t.f),
      mp: shareOf(t.m, whole),
      fp: shareOf(t.f, whole),
    };
  });
  protected readonly top = computed(() => this.cat().groups.find((g) => (g.x ?? 0) > 0) ?? null);
  protected readonly low = computed(() => smallestOf(this.cat()));
  protected readonly stamp = computed(() => {
    const s = stampOf(this.data().lastVote);
    return s && shape(s);
  });
  protected readonly peak = computed(() => {
    let at: number | null = null,
      best = 0;
    for (const h of this.data().hours) {
      const n = pickSex(h.c, this.sex()) ?? 0;
      if (n > best) [at, best] = [h.h, n];
    }
    return {
      at: at === null ? '—' : hourStr(at),
      n: at === null ? null : best,
      note: at === 8 ? vc('vcPeakNote', { h: hourStr(8) }) : '',
    };
  });
}
