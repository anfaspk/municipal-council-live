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
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, shareOf } from './voters.model';

@Component({
  selector: 'section[vcKpis]',
  imports: [VcTPipe, GlyphComponent, CountUpDirective],
  providers: [CountUpGroup],
  host: { class: 'vc-kpis' },
  template: `<div class="vc-kpi main">
      <em>{{ (sex() === 'm' ? 'vcTotalM' : sex() === 'f' ? 'vcTotalF' : 'vcTotalAll') | vcT }}</em>
      @if (k().total !== null) {
        <b data-fig="vc.total" [mjCountUp]="k().total!" [countDuration]="900"></b>
      } @else {
        <b data-fig="vc.total">—</b>
      }
      <small>{{ when() }}</small>
    </div>
    <div class="vc-kpi" [class.mute]="sex() === 'f'">
      <span class="vc-kg" mjGlyph="m"></span>
      <em>{{ 'vcMen' | vcT }}</em>
      @if (k().m !== null) {
        <b data-fig="vc.m" [mjCountUp]="k().m!" [countDuration]="900"></b>
      } @else {
        <b data-fig="vc.m">—</b>
      }
      <small>{{ 'vcOfVoters' | vcT: { p: share(k().m, k().all) } }}</small>
    </div>
    <div class="vc-kpi" [class.mute]="sex() === 'm'">
      <span class="vc-kg" mjGlyph="f"></span>
      <em>{{ 'vcWomen' | vcT }}</em>
      @if (k().f !== null) {
        <b data-fig="vc.f" [mjCountUp]="k().f!" [countDuration]="900"></b>
      } @else {
        <b data-fig="vc.f">—</b>
      }
      <small>{{ 'vcOfVoters' | vcT: { p: share(k().f, k().all) } }}</small>
    </div>
    @for (top of tops(); track top.key) {
      <div class="vc-kpi">
        <em>{{ top.key | vcT }}</em>
        @if (top.row; as r) {
          <b class="txt" [attr.data-fig]="top.fig"><i [style.--c]="color(r.type.id)"></i>{{ label(r.type) }}</b>
          <small>{{ 'vcOfVotes' | vcT: { p: share(r.x, top.whole) } }}</small>
        } @else {
          <b class="txt" [attr.data-fig]="top.fig">—</b>
        }
      </div>
    }
    <div class="vc-kpi" [attr.title]="peakNote()">
      <em>{{ 'vcPeak' | vcT }}</em>
      <b data-fig="vc.peak">{{ peak() }}</b>
      @if (stamp(); as t) {
        <small>{{ 'vcLastVote' | vcT: { t } }}</small>
      }
    </div>`,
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

  protected color = colorOf;
  protected label = name;
  protected share(part: number | null, whole: number | null): string {
    return shareOf(part, whole);
  }
  protected readonly when = computed(() => {
    const r = this.range();
    return r ? vc('vcFromTo', { a: hourStr(r.from), b: hourStr(r.to + 1) }) : vc('vcSoFar');
  });
  protected readonly tops = computed(() => {
    const k = this.k();
    return [
      { key: 'vcTopWork', row: k.work, whole: k.workTotal, fig: 'vc.top.work' },
      { key: 'vcTopEdu', row: k.edu, whole: k.eduTotal, fig: 'vc.top.edu' },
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
