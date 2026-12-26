import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { t } from '../../../core/i18n/i18n';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { ScreenState } from '../../../core/screen/screen.state';
import { TurnoutStore } from '../../../data/turnout.store';
import { clockStr, name } from '../../../domain/format';
import { regionName, regionOrder, wilayatName } from '../../../domain/places/places';
import type { VillageDetail } from '../../../domain/stats/place';
import { registered, registeredOf } from '../../../domain/stats/registered';
import type { Counts } from '../../../domain/stats/stats';
import { turnout } from '../../../domain/stats/turnout';
import type { StatTone } from '../../../shared/ui/phone/stat-cards.component';
import type { TurnoutFigs } from '../../../shared/ui/phone/turnout.model';
import { levelOf } from '../detail/detail-url';
import { DetailState } from '../detail/detail.state';
import { vilTurnout } from '../detail/vil/vil.model';
import { agesOf } from '../insights/insights.model';
import { CardsView } from '../phone/cards.view';
import { cardsFrom } from '../phone/phone-dash.model';
import {
  agesCard,
  funnelCard,
  hoursCard,
  listLine,
  listRows,
  rateCard,
  towersCard,
  unreadLine,
  unreadRows,
} from './stats-cards';
import { StatsHold } from './stats-hold';
import { StatsMemo } from './stats-memo';
import { listed, type PlaceNow, type PlaceRow } from './stats.model';


const counts = (t: number, m: number, f: number): Counts => ({ t, m, f });
const rateOf = (part: number | null, whole: number | null) =>
  whole && part !== null ? (part / whole) * 100 : null;
const OLD_POLLS = 3;
const FIG: Record<StatTone, string> = {
  pop: 'population',
  reg: 'registered',
  unr: 'unregistered',
  vot: 'voted',
};
const PLACE_FIG: Record<StatTone, string> = { pop: 'pop', reg: 'reg', unr: 'unreg', vot: 'voted' };
@Injectable()
export class StatsView extends CardsView {
  private readonly stats = inject(TurnoutStore);
  private readonly detail = inject(DetailState);
  private readonly screen = inject(ScreenState);
  private readonly hold = inject(StatsHold);
  private readonly clock = inject(ServerClock);
  private readonly memo = inject(StatsMemo);

  readonly at = linkedSignal<
    { at: ReturnType<DetailState['at']>; stay: boolean },
    ReturnType<DetailState['at']>
  >({
    source: () => ({ at: this.detail.at(), stay: this.screen.heading() !== 'stats' }),
    computation: (s, prev) => (s.stay && prev ? prev.value : s.at),
  });
  readonly vils = signal(false);
  readonly level = computed(() => {
    const a = this.at();
    return a ? levelOf(a) : 'nat';
  });
  readonly gov = computed(() => {
    const a = this.at();
    return a ? this.stats.gov(a.gov) : null;
  });
  private readonly wil = computed(() => {
    const id = this.at()?.wil;
    return id === undefined ? undefined : this.gov()?.wils.find((w) => w.id === id);
  });
  readonly villages = computed(() => {
    this.hold.tick();
    const id = this.at()?.wil;
    return id === undefined ? undefined : this.stats.villages(id);
  });
  private readonly wilOwn = computed(() => {
    this.hold.tick();
    const id = this.at()?.wil;
    return id === undefined ? undefined : this.stats.wilayat(id);
  });
  private readonly vrow = computed(() => {
    const id = this.at()?.vil;
    return id === undefined ? undefined : this.villages()?.find((v) => v.id === id);
  });
  readonly vil = computed((): VillageDetail | undefined => {
    this.hold.tick();
    const at = this.at();
    if (at?.vil === undefined || at.wil === undefined) return undefined;
    const own = this.stats.placeAt('vil', at.vil),
      row = this.vrow() ? this.stats.placeAt('wil', at.wil) : null;
    return own !== null && (row === null || own >= row - this.stats.every())
      ? this.stats.villageDetail(at.vil)
      : undefined;
  });
  private readonly ownAt = computed(() => {
    this.hold.tick();
    const at = this.at();
    if (at?.wil === undefined) return null;
    return at.vil !== undefined && this.vil()
      ? this.stats.placeAt('vil', at.vil)
      : this.stats.placeAt('wil', at.wil);
  });

  readonly title = computed(() => {
    const a = this.at();
    if (!a) return '';
    if (a.vil !== undefined) return name(this.vrow()) || '…';
    return a.wil !== undefined ? this.wil()?.name || wilayatName(a.wil) : regionName(+a.gov);
  });

  readonly now = computed((): PlaceNow => {
    const g = this.gov(),
      w = this.wil(),
      d = this.vil();
    switch (this.level()) {
      case 'nat': {
        const n = this.stats.national(),
          known = (k: 'population' | 'registered' | 'regM' | 'regF') =>
            n.unread.includes(k) ? null : n[k];
        return {
          t: known('registered') === null ? null : n.turnout,
          reg: { t: known('registered'), m: known('regM'), f: known('regF') },
          voted: counts(n.voted, n.votedM, n.votedF),
          pop: known('population'),
          hours: n.hours,
          ages: agesOf(this.stats.govs()),
        };
      }
      case 'gov':
        if (g)
          return {
            t: turnout(g),
            reg: registeredOf(g),
            voted: counts(g.voted, g.votedM, g.votedF),
            pop: g.pop?.t ?? null,
            hours: g.hours,
            ages: g.ages,
          };
        break;
      case 'wil':
        if (w && (this.ready() || w.reg > 0))
          return {
            t: turnout(w),
            reg: registeredOf(w),
            voted: counts(w.voted, w.votedM, w.votedF),
            pop: this.wilOwn()?.pop.t ?? null,
            hours: w.hours,
            ages: w.ages,
          };
        break;
      case 'vil':
        if (d)
          return {
            t: vilTurnout(d, undefined),
            reg: registered(d.reg, d),
            voted: d.voted,
            pop: d.pop.t,
            hours: [],
            ages: d.ages?.voted ?? null,
          };
    }
    return NOTHING;
  });
  readonly ready = computed(() => {
    switch (this.level()) {
      case 'wil':
        return !!this.wilOwn();
      case 'vil':
        return !!this.vil();
      default:
        return true;
    }
  });

  readonly figs = computed((): TurnoutFigs => {
    const n = this.now(),
      r = this.vrow();
    if (!this.ready())
      return r && !this.vil()
        ? { t: r.t, part: r.voted, whole: r.reg }
        : { t: null, part: null, whole: null };
    return { t: n.t, part: n.voted.t, whole: n.reg.t };
  });
  readonly pair = computed(() => {
    const n = this.now();
    if (!this.ready()) return { m: null, f: null };
    return { m: rateOf(n.voted.m, n.reg.m), f: rateOf(n.voted.f, n.reg.f) };
  });
  readonly stale = computed(() => {
    const at = this.stats.staleAt(),
      own = this.ownAt(),
      old = own !== null && this.clock.now() - own > OLD_POLLS * this.stats.every(),
      said = own !== null && (at || old) ? clockStr(own) : at;
    return said ? t('figuresAt', { t: said }) : '';
  });
  protected readonly figures = computed(() => {
    const n = this.now();
    return this.ready() ? cardsFrom(n.pop, n.reg.t, n.voted.t) : cardsFrom(null, null, null);
  });
  protected fig(tone: StatTone): string {
    return this.level() === 'nat' ? 'kpi.' + FIG[tone] : 'place.flow.' + PLACE_FIG[tone];
  }

  readonly hours = computed(() => hoursCard(this.now(), this.memo.hours()));
  readonly ages = computed(() => agesCard(this.now().ages));

  readonly under = computed(() =>
    this.level() === 'nat' ? 'gov' : this.level() === 'gov' ? 'wil' : 'vil',
  );
  private readonly rows = computed((): readonly PlaceRow[] => {
    switch (this.level()) {
      case 'nat':
        return [...this.stats.govs()]
          .sort((a, b) => regionOrder(a.apiId) - regionOrder(b.apiId))
          .map((g) => ({
            id: g.apiId,
            name: name(g),
            reg: g.reg,
            voted: g.voted,
            votedF: g.votedF,
          }));
      case 'gov':
        return this.gov()?.wils ?? [];
      default:
        return (this.villages() ?? []).map((v) => ({
          id: v.id,
          name: name(v),
          reg: v.reg,
          voted: v.voted,
          votedF: v.vF,
        }));
    }
  });
  readonly rowsRead = computed((): 'in' | 'wait' | 'none' => {
    const a = this.at();
    if (!a) return 'in';
    if (this.level() !== 'gov') return this.villages() ? 'in' : 'wait';
    if (this.stats.wilsKnown(+a.gov)) return 'in';
    return this.stats.regionRead(+a.gov) ? 'none' : 'wait';
  });
  readonly listAt = computed(() => {
    const g = this.level() === 'gov' ? this.gov() : null;
    return g && this.rowsRead() === 'in' ? this.stats.wilayatAt(g.apiId) : null;
  });
  readonly towers = computed(() =>
    towersCard(listed(this.rows(), 'votes'), this.now().voted.t ?? 0, this.at()?.gov),
  );
  private readonly ranked = computed(() => listed(this.rows(), this.memo.by()));
  readonly list = computed(() =>
    this.rowsRead() === 'none'
      ? this.rows().map((r) => unreadLine(r, this.memo.by(), this.under()))
      : this.ranked().map((r) => listLine(r, this.memo.by(), this.under())),
  );
  readonly listTable = computed(() =>
    this.rowsRead() === 'none' ? unreadRows(this.rows()) : listRows(this.ranked()),
  );

  readonly funnel = computed(() => funnelCard(this.now()));
  readonly rate = computed(() => rateCard(this.vil(), this.now()));
}

const NOTHING: PlaceNow = {
  t: null,
  reg: { t: null, m: null, f: null },
  voted: { t: null, m: null, f: null },
  pop: null,
  hours: [],
  ages: null,
};
