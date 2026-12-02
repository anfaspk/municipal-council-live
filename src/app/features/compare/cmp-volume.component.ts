import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection, turnoutOf } from '../../domain/compare/compare';
import { fmt, pct } from '../../domain/format';
import { DigitsPipe } from '../../shared/ui/format.pipes';
import { CmpTPipe } from './cmp-t.pipe';
import { colorOf } from './compare.model';

@Component({
  selector: 'section[cmpVolume]',
  imports: [CmpTPipe, DigitsPipe],
  template: `<header class="cmp-ch">
      <div>
        <h3 class="mj-micro gold">{{ 'cmpRegistered' | cmpT }} · {{ 'cmpVoted' | cmpT }}</h3>
        <p class="mj-panel-title">{{ 'cmpWilNote' | cmpT }}</p>
      </div>
    </header>
    <ol class="cmp-vol">
      @for (r of rows(); track r.code; let i = $index) {
        <li [style.--c]="r.color" [style.--i]="i">
          <span class="cmp-gy"><i></i>{{ r.year | digits }}</span>
          <div class="cmp-vbar" role="img" [attr.aria-label]="r.say">
            <span class="reg" [style.--k]="r.regK"><i class="vot" [style.--k]="r.votK"></i></span>
          </div>
          <span class="cmp-vfig"><b>{{ r.votes }}</b> / {{ r.reg }}</span>
          <span class="cmp-vt">{{ r.turnout }}</span>
        </li>
      }
    </ol>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpVolumeComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly rows = computed(() => {
    const els = this.els(),
      top = Math.max(1, ...els.map((e) => e.reg.t));
    return els.map((e) => {
      const t = turnoutOf(e);
      return {
        code: e.code,
        color: colorOf(e.code),
        year: e.year,
        regK: e.reg.t / top,
        votK: e.has && e.reg.t ? Math.min(1, e.v.t / e.reg.t) : 0,
        votes: e.has ? fmt(e.v.t) : '—',
        reg: fmt(e.reg.t),
        turnout: t === null ? '—' : pct(t),
        say: (e.has ? fmt(e.v.t) : '—') + ' / ' + fmt(e.reg.t),
      };
    });
  });
}
