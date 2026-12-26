import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, hourStr, name, stampStr } from '../../domain/format';
import { stampOf } from '../../domain/stats/stamp';
import { Voters } from '../../domain/voters/voters';
import { pickSex, VtSex } from '../../domain/voters/voters-view';
import { LiveTextDirective } from '../../shared/motion/live.directive';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { latestOf, mostWomenOf, shareOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcSummary]',
  imports: [LiveTextDirective, VcTPipe, GlyphComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-sum' },
  template: `@if (total()) {<article class="vc-fact total" [style.--i]="0">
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
    </article>}
    @if (latest(); as l) {
      <article class="vc-fact now" [style.--i]="1">
        <em class="vc-fact-k">{{ 'vcNowT' | vcT: { h: hour(l.h) } }}</em>
        <b class="vc-fact-v" data-fig="vc.now" [mjCountUp]="l.n" [countDuration]="900"></b>
        <small class="vc-fact-n">{{ 'vcNowAvg' | vcT: { n: fmtN(l.avg) } }}</small>
      </article>
    }
    @if (women(); as w) {
      <article class="vc-fact fem" [style.--i]="2">
        <em class="vc-fact-k">{{ 'vcFemT' | vcT }}</em>
        <b class="vc-fact-t" data-fig="vc.fem">{{ label(w.group.type) }}</b>
        <span class="vc-fact-p" [mjLive]="'vcFemSay' | vcT: { p: womenShare(w.group) }"></span>
        <span class="vc-fact-bar" aria-hidden="true"><i [style.--k]="w.part"></i></span>
      </article>
    }
    <article class="vc-fact peak" [style.--i]="3" [attr.title]="peak().note">
      <em class="vc-fact-k">{{ 'vcPeakT' | vcT }}</em>
      <b class="vc-fact-v" data-fig="vc.peak">{{ peak().at }}</b>
      @if (peak().n; as n) {
        <small class="vc-fact-n">{{ 'vcPeakSay' | vcT: { n: fmtN(n) } }}</small>
      }
    </article>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcSummaryComponent {
  readonly data = input.required<Voters>();
  readonly cat = input.required<VcCategory>();
  readonly sex = input<VtSex>('all');
  readonly total = input(true);

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected readonly fmtN = fmt;
  protected readonly hour = hourStr;
  protected readonly label = name;
  protected readonly womenShare = (g: { m: number | null; f: number | null }) =>
    shareOf(g.f, g.m === null || g.f === null ? null : g.m + g.f);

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
  protected readonly latest = computed(() => latestOf(this.data(), this.sex()));
  protected readonly women = computed(() => mostWomenOf(this.cat()));
  protected readonly stamp = computed(() => {
    const s = stampOf(this.data().lastVote);
    return s && stampStr(s);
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
