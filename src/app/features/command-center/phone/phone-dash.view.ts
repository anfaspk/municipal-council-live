import { computed, inject, Injectable } from '@angular/core';
import { ServerClock } from '../../../core/clock/server-clock.service';
import { t } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { digits, fmt, name, pct, pctOf, stampStr } from '../../../domain/format';
import { regionOrder } from '../../../domain/places/places';
import { band, turnout, yetOf } from '../../../domain/stats/turnout';
import type { PhoneTableRow } from '../../../shared/ui/phone/phone-table.component';
import type { StatTone } from '../../../shared/ui/phone/stat-cards.component';
import type { TurnoutFigs } from '../../../shared/ui/phone/turnout.model';
import { pulseView, type PulseSide } from '../pulse/pulse.model';
import { CardsView } from './cards.view';
import { cardFigures, notVoted, topThree } from './phone-dash.model';
import { pd } from './phone-dash-strings';


export interface SplitBar {
  key: string;
  label: string;
  total: string;
  m: { k: number; text: string };
  f: { k: number; text: string };
}
const FIG: Record<StatTone, string> = {
  pop: 'kpi.population',
  reg: 'kpi.registered',
  unr: 'kpi.unregistered',
  vot: 'kpi.voted',
};

@Injectable()
export class PhoneDashView extends CardsView {
  private readonly stats = inject(TurnoutStore);
  private readonly clock = inject(ServerClock);
  readonly topBy = this.pref.topBy;

  readonly figs = computed((): TurnoutFigs => {
    const n = this.stats.national(),
      known = !n.unread.includes('registered');
    return { t: known ? n.turnout : null, part: n.voted, whole: known ? n.registered : null };
  });
  readonly stale = computed(() => this.stats.staleAt() !== null);
  readonly note = computed(() => {
    const at = this.stats.staleAt(),
      last = this.stats.lastVote();
    if (at) return t('figuresAt', { t: at });
    return last ? t('lastUpdate') + ' • ' + stampStr(last) : '';
  });
  readonly live = computed(() =>
    this.stale() || this.clock.unknown() ? '' : pd(this.stats.done() ? 'pdClosed' : 'pdLive'),
  );

  protected readonly figures = computed(() => cardFigures(this.stats.national()));
  protected fig(tone: StatTone): string {
    return FIG[tone];
  }

  private readonly govs = computed(() =>
    [...this.stats.govs()].sort((a, b) => regionOrder(a.apiId) - regionOrder(b.apiId)),
  );
  readonly rows = computed((): PhoneTableRow[] =>
    this.govs().map((g) => ({
      id: g.id,
      name: name(g),
      cells: [pct(turnout(g)), fmt(g.voted), fmt(g.reg)],
      dot: 'var(--gov-' + g.id + ')',
      pill: band(turnout(g)),
      figs: ['turnout', 'voted', 'registered'].map((k) => 'gov.' + g.id + '.' + k),
    })),
  );

  readonly sexes = computed(() => {
    const p = pulseView(this.stats.national()),
      side = (s: PulseSide, o: PulseSide) => ({
        sex: s.sex,
        label: s.label,
        turnout: s.turnout,
        k: s.k ?? 0,
        voted: fmt(s.voted),
        reg: s.reg === null ? '—' : fmt(s.reg),
        lead: s.k !== null && o.k !== null && s.k > o.k,
      });
    return [side(p.m, p.f), side(p.f, p.m)];
  });
  readonly splits = computed((): SplitBar[] => {
    const n = this.stats.national(),
      p = pulseView(n),
      yet = notVoted(n),
      sum = yet ? yet.m + yet.f : 0,
      part = (v: number) => ({
        k: sum ? v / sum : 0,
        text: sum ? pctOf(v, sum) + ' · ' + fmt(v) : '—',
      }),
      known = !n.unread.includes('registered');
    return [
      {
        key: 'reg',
        label: pd('pdSReg'),
        total: known ? fmt(n.registered) : '—',
        m: { k: p.m.regK, text: p.m.regShare },
        f: { k: p.f.regK, text: p.f.regShare },
      },
      {
        key: 'voted',
        label: pd('pdSVoted'),
        total: fmt(n.voted),
        m: { k: p.m.voteK, text: p.m.voteShare },
        f: { k: p.f.voteK, text: p.f.voteShare },
      },
      {
        key: 'yet',
        label: t('notVoted'),
        total: known ? fmt(yetOf(n.registered, n.voted)) : '—',
        m: part(yet?.m ?? 0),
        f: part(yet?.f ?? 0),
      },
    ];
  });

  readonly top = computed(() => {
    const by = this.topBy(),
      all = this.stats.national().voted,
      three = topThree(this.govs(), by);
    return {
      rows: three.rows.map(({ gov, k }, i) => ({
        id: gov.id,
        rank: digits(i + 1),
        name: name(gov),
        k,
        share: by === 'votes' ? pctOf(gov.voted, all) : pct(turnout(gov)),
      })),
      k: all ? three.votes / all : 0,
      share: pctOf(three.votes, all),
      votes: fmt(three.votes),
    };
  });
}
