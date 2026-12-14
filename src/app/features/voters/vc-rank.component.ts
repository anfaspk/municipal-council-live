import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { digits, fmt, name } from '../../domain/format';
import { VtList } from '../../domain/voters/voters';
import { CountUpDirective, CountUpGroup } from '../../shared/motion/count-up.directive';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { VcTPipe } from './vc-t.pipe';
import { vc } from './voters-strings';
import { colorOf, gapOf, shareOf, VcCategory } from './voters.model';

@Component({
  selector: 'section[vcRank]',
  imports: [VcTPipe, CountUpDirective, GlyphComponent],
  providers: [CountUpGroup],
  host: { class: 'vc-card vc-rank' },
  template: `<header class="vc-ch">
      <span class="vc-kick">{{ 'vcRankK' | vcT }}</span>
      <h3 class="vc-h">{{ 'vcRankT' | vcT: { c: (list() === 'work' ? 'vcWork' : 'vcEdu') | vcT } }}</h3>
      <p class="vc-s">{{ 'vcRankS' | vcT }}</p>
    </header>
    <ol class="vc-rk-l">
      @for (r of rows(); track r.id) {
        <li>
          <button type="button" class="vc-rk" [class.on]="r.id === lit()" [attr.aria-pressed]="r.id === lit()" [style.--c]="r.color"
            [style.--k]="r.k" [style.--i]="$index" [attr.aria-describedby]="'vc-tip-rk-' + r.id" (click)="pick.emit(r.id)">
            <span class="vc-rk-n" aria-hidden="true">{{ r.rank }}</span>
            <span class="vc-rk-name">{{ r.name }}</span>
            <span class="vc-rk-v">
              @if (r.x !== null) {
                <b [attr.data-fig]="'vc.' + list() + '.' + r.id" [mjCountUp]="r.x" [countDuration]="800"></b>
              } @else {
                <b [attr.data-fig]="'vc.' + list() + '.' + r.id">—</b>
              }
              <small>{{ r.share }}</small>
            </span>
            <span class="vc-rk-bar" aria-hidden="true"><i></i></span>
            <span class="vc-tip" [id]="'vc-tip-rk-' + r.id" aria-hidden="true">
              <span class="vc-tip-h"><i></i>{{ r.name }}</span>
              <span class="vc-tip-r">{{ 'vcTipVotes' | vcT }}<b>{{ r.votes }}</b></span>
              <span class="vc-tip-r">{{ 'vcTipShare' | vcT }}<b>{{ r.share }}</b></span>
              <span class="vc-tip-r"><span><span class="vc-g m" mjGlyph="m"></span>{{ 'vcMen' | vcT }}</span><b>{{ r.m }}</b></span>
              <span class="vc-tip-r"><span><span class="vc-g f" mjGlyph="f"></span>{{ 'vcWomen' | vcT }}</span><b>{{ r.f }}</b></span>
              @if (r.gap) {
                <span class="vc-tip-n">{{ r.gap }}</span>
              }
              @if (r.id !== lit()) {
                <span class="vc-tip-n">{{ 'vcTipPress' | vcT }}</span>
              }
            </span>
          </button>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcRankComponent {
  readonly cat = input.required<VcCategory>();
  readonly list = input.required<VtList>();
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  constructor() {
    inject(CountUpGroup).live = true;
  }

  protected readonly rows = computed(() => {
    const c = this.cat();
    return c.groups.map((g) => {
      const both = g.m !== null && g.f !== null ? g.m + g.f : null;
      return {
        id: g.type.id,
        rank: digits(g.rank),
        name: name(g.type),
        x: g.x,
        k: g.k,
        share: shareOf(g.x, c.total),
        color: colorOf(g.type.id),
        votes: g.x === null ? '—' : fmt(g.x),
        m: g.m === null ? '—' : fmt(g.m) + ' · ' + shareOf(g.m, both),
        f: g.f === null ? '—' : fmt(g.f) + ' · ' + shareOf(g.f, both),
        gap: this.gap(c, g.type.id),
      };
    });
  });
  private gap(c: VcCategory, id: number): string {
    const d = gapOf(c, id);
    if (!d) return '';
    const g = name(d.other.type);
    if (d.lead === 'level') return vc('vcTipLevel', { g });
    return vc(d.lead === 'ahead' ? 'vcTipAhead' : 'vcTipBehind', { n: fmt(d.n), g });
  }
}
