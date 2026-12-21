import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { clockStr, dayHalf, hourNum, pad2 } from '../../../domain/format';
import { intlTag } from '../../../domain/locale';
import { mfT } from './map-full-strings';
import { dhmsOf, omanHms, votingClock } from './map-clock.model';

@Component({
  selector: 'div[mfClock]',
  host: {
    class: 'mf-clk',
    '[class.is-open]': 'clock().phase === "open"',
    '[class.is-closed]': 'clock().phase === "closed"',
  },
  templateUrl: './map-clock.component.html',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapClockComponent {
  private readonly server = inject(ServerClock);
  private readonly now = signal(this.server.now());
  protected readonly s = {
    wait: mfT('mfClkWait'),
    before: mfT('mfClkBefore'),
    open: mfT('mfClkOpen'),
    closed: mfT('mfClkClosed'),
    from: mfT('mfClkFrom'),
    to: mfT('mfClkTo'),
    now: mfT('mfClkNow'),
    d: mfT('cdnD'),
    h: mfT('cdnH'),
    m: mfT('cdnM'),
    s: mfT('cdnS'),
  };
  private readonly day = new Intl.DateTimeFormat(intlTag('number'), {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Muscat',
  });
  protected readonly clock = computed(() =>
    this.server.closed()
      ? { phase: 'closed' as const, secs: 0, done: 1 }
      : votingClock(this.server.votingStart(), this.server.votingEnd(), this.now()),
  );
  protected readonly label = computed(() => this.s[this.clock().phase]);
  protected readonly time = computed(() => {
    const c = this.clock();
    if (!c.secs) return null;
    const p = dhmsOf(c.secs);
    return [p.d, p.h, p.m, p.s].map(pad2).join(':');
  });
  protected readonly units = computed(() => {
    const c = this.clock();
    if (c.phase === 'wait') return null;
    const p = dhmsOf(c.secs),
      known = c.phase === 'closed' || c.secs > 0,
      v = (n: number) => (known ? pad2(n) : '--');
    return [
      { k: 'd', v: v(p.d), l: this.s.d },
      { k: 'h', v: v(p.h), l: this.s.h },
      { k: 'm', v: v(p.m), l: this.s.m },
      { k: 's', v: v(p.s), l: this.s.s },
    ];
  });
  protected readonly from = computed(() => this.at(this.server.votingStart()));
  protected readonly to = computed(() => this.at(this.server.votingEnd()));
  protected readonly nowAt = computed(() => {
    const ms = this.now(),
      p = omanHms(ms);
    return {
      t: hourNum(p.h) + ':' + pad2(p.m) + ':' + pad2(p.s) + '\u00A0' + dayHalf(p.h),
      d: this.day.format(ms),
    };
  });
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.tick();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  private at(ms: number | null): { t: string; d: string } {
    return ms === null ? { t: '—', d: '' } : { t: clockStr(ms), d: this.day.format(ms) };
  }
  private tick(): void {
    const now = this.server.now();
    this.now.set(now);
    this.timer = setTimeout(() => this.tick(), 1000 - (((now % 1000) + 1000) % 1000) + 5);
  }
}
