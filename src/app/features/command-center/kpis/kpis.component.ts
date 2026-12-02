import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { yetOf } from '../../../domain/stats/turnout';
import { pctOf } from '../../../domain/format';
import { BaseField } from '../../../domain/stats/stats';
import { BootFlag } from '../../../shared/motion/boot';
import { Kpi, KpiTileComponent } from '../../../shared/ui/kpi-tile.component';
const share = (part: number, whole: number): number => (whole ? (part / whole) * 100 : 0);
@Component({
  selector: 'section.cc-kpis',
  imports: [KpiTileComponent],
  template: `<div class="mj-glass mj-tile k1" [kpi]="tiles()[0]" [value]="values()[0]" fig="kpi.population"></div>
    <div class="mj-glass mj-tile k2" [kpi]="tiles()[1]" [value]="values()[1]" fig="kpi.registered"></div>
    <div class="mj-glass mj-tile k3" [kpi]="tiles()[2]" [value]="values()[2]" fig="kpi.yet"></div>
    <div class="mj-glass mj-tile k4" [kpi]="tiles()[3]" [value]="values()[3]" fig="kpi.voted"></div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpisComponent {
  private readonly stats = inject(TurnoutStore);
  private readonly instant = !inject(BootFlag).first;
  protected readonly values = computed(
    (): [number | null, number | null, number | null, number] => {
      const n = this.stats.national(),
        known = (k: BaseField, v: number) => (n.unread.includes(k) ? null : v);
      return [
        known('population', n.population),
        known('registered', n.registered),
        known('registered', yetOf(n.registered, n.voted)),
        n.voted,
      ];
    },
  );
  protected readonly tiles = computed((): [Kpi, Kpi, Kpi, Kpi] => {
    const n = this.stats.national(),
      instant = this.instant,
      of = (a: BaseField | null, b: BaseField, part: number, whole: number) =>
        (a && n.unread.includes(a)) || n.unread.includes(b) ? '—' : pctOf(part, whole);
    const zero = new Array(14).fill(0),
      hv = n.hours.map((h) => h.v);
    return [
      {
        label: t('population'),
        icon: 'people',
        ring: 100,
        ringColor: 'var(--data-cyan)',
        foot: t('base'),
        spark: zero,
        instant,
      },
      {
        label: t('registered'),
        icon: 'badge',
        ring: share(n.registered, n.population),
        foot: of('registered', 'population', n.registered, n.population) + ' ' + t('ofPop'),
        spark: zero,
        instant,
      },
      {
        label: t('yetToVote'),
        icon: 'people',
        ring: share(yetOf(n.registered, n.voted), n.registered),
        ringColor: 'var(--gold)',
        foot:
          of(null, 'registered', yetOf(n.registered, n.voted), n.registered) + ' ' + t('ofRegd'),
        spark: zero,
        sparkColor: 'var(--gold)',
        instant,
      },
      {
        label: t('totalVoted'),
        icon: 'ballot',
        ring: n.turnout,
        ringColor: 'var(--declared)',
        foot: of(null, 'registered', n.voted, n.registered) + ' ' + t('ofRegd'),
        spark: (hv.length < 2 ? [0, 0, ...hv] : hv).slice(-14),
        sparkColor: 'var(--declared)',
        instant,
      },
    ];
  });
}
