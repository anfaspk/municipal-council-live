import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  ViewEncapsulation,
} from '@angular/core';
import { CountUpDirective } from '../../../shared/motion/count-up.directive';
import { GlideDirective } from '../../../shared/motion/glide.directive';
import { TvRollDirective } from '../motion/tv-roll.directive';
import { DigitsPipe, FmtPipe } from '../../../shared/ui/format.pipes';
import { TvTPipe as TPipe } from '../../../shared/ui/tv-t.pipe';
import { WilayatStat } from '../tv-geometry';
import { TvSlideState } from './tv-slide-state';

@Component({
  selector: 'div[appTvWilayatTable]',
  imports: [CountUpDirective, GlideDirective, TvRollDirective, FmtPipe, TPipe, DigitsPipe],
  host: { '[class.two]': 'rows().length > 3' },
  template: `
    <div class="tv-ch"><span class="mj-micro">{{ 'byWil' | t }} · {{ 'votesOfReg' | t }}</span></div>
    <div class="tv-wrs" [style.--rows]="perColumn()" [mjGlide]="laid()" glideRise="tv-up" [glideLift]="0.035">
      @for (r of laid(); track r.id) {
        <div class="tv-wr" [class]="r.band" [class.hi]="spot() === r.i" [style.--j]="$index" [style.--at]="r.i" [attr.data-id]="r.id" [attr.data-at]="r.i">
          @for (u of state.rose(r.id); track u.seq) {<i class="tv-rose" aria-hidden="true"></i><span class="tv-climb mj-num" aria-hidden="true">{{ u.n | digits }}</span>}
          <span class="r mj-num" [tvRoll]="r.rank | digits"></span>
          <span class="nm">{{ r.name }}</span>
          <b class="pc mj-num" [attr.data-fig]="'tv.wil.' + r.id + '.turnout'" [mjCountUp]="r.t" countFormat="pct" [countDuration]="1400" countGroup="table"></b>
          <span class="ct mj-num"><em data-beside [mjCountUp]="r.voted" [countDuration]="1400" countGroup="table"></em><span class="of">&ngsp;/ {{ r.reg | fmt }}</span></span>
        </div>
      }
    </div>
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvWilayatTableComponent {
  readonly rows = input.required<WilayatStat[]>();
  protected readonly state = inject(TvSlideState);
  protected readonly spot = this.state.spot;
  private readonly came = linkedSignal<WilayatStat[], number[]>({
    source: this.rows,
    computation: (rows, was) => {
      const ids = new Set(rows.map((r) => r.id));
      return was?.value.length === ids.size && was.value.every((id) => ids.has(id))
        ? was.value
        : [...ids];
    },
  });
  protected readonly laid = computed(() => {
    const by = new Map(this.rows().map((r) => [r.id, r]));
    return this.came().map((id) => by.get(id)!);
  });
  protected readonly perColumn = computed(() => {
    const n = this.rows().length;
    return n > 3 ? Math.ceil(n / 2) : n;
  });
}
