import { t, TextPart } from '../../../core/i18n/i18n';
import { name } from '../../../domain/format';
import { lang } from '../../../domain/locale';
import { regionOrder, wilOrder } from '../../../domain/places/places';
import { ranksOf } from '../../../domain/rank';
import { Gov, WilRow } from '../../../domain/stats/stats';
import { Band, band, National, turnout, yetOf } from '../../../domain/stats/turnout';
import { AgeView, agesOf, ageView } from '../../command-center/insights/insights.model';
import { focusView, GenderRow } from '../../command-center/map/map-focus.model';

/* What the full-screen map's two side columns show. Pure, no Angular. */

export type NavSort = 'turnout' | 'name';
export interface NavRow {
  key: string;
  id: string;
  fig: string;
  name: string;
  p: number;
  band: Band;
  rank: number;
  voted: number;
  reg: number;
  m: number | null;
  f: number | null;
  pm: number | null;
  pf: number | null;
}

function shares(m: number | null, f: number | null): { pm: number | null; pf: number | null } {
  const both = (m ?? 0) + (f ?? 0),
    part = (n: number | null) => (n === null || !both ? null : (n / both) * 100);
  return { pm: part(m), pf: part(f) };
}
function split(x: Gov | WilRow): Pick<NavRow, 'm' | 'f' | 'pm' | 'pf'> {
  const m = x.sexUnread ? null : x.votedM,
    f = x.sexUnread ? null : x.votedF;
  return { m, f, ...shares(m, f) };
}

export function navRows(
  ranked: readonly Gov[],
  rankOf: (id: string) => number,
  sort: NavSort,
): NavRow[] {
  return ranked
    .map((g) => ({ g, name: name(g), p: turnout(g), order: regionOrder(g.apiId) }))
    .sort(
      (a, b) =>
        (sort === 'name' ? a.name.localeCompare(b.name, lang()) : b.p - a.p) || a.order - b.order,
    )
    .map(({ g, name, p }) => ({
      key: g.id,
      id: g.id,
      fig: 'gov.' + g.id,
      name,
      p,
      band: band(p),
      rank: rankOf(g.id),
      voted: g.voted,
      reg: g.reg,
      ...split(g),
    }));
}

export function wilNavRows(g: Gov): NavRow[] {
  const rows = g.wils
    .map((w) => ({ w, p: turnout(w) }))
    .sort((a, b) => b.p - a.p || wilOrder(a.w.id) - wilOrder(b.w.id));
  const ranks = ranksOf(rows, (r) => r.p);
  return rows.map(({ w, p }, i) => ({
    key: g.id + ':' + w.id,
    id: w.name,
    fig: 'wil.' + w.id,
    name: w.name,
    p,
    band: band(p),
    rank: ranks[i]!,
    voted: w.voted,
    reg: w.reg,
    ...split(w),
  }));
}

export interface DeepWil {
  key: string;
  gov: string;
  name: string;
  /** Its governorate, named only in the national list. */
  sub: string;
  rank: number;
  voted: number;
  reg: number;
  t: number;
  band: Band;
}
export interface DeepView {
  key: string;
  name: string;
  t: number;
  band: Band;
  reg: number | null;
  voted: number;
  yet: number | null;
  rank: number | null;
  share: number | null;
  wilTitle: string;
  wilCount: number;
  /** Second, first, third: the podium's order on the page. */
  pods: (DeepWil | null)[];
  votes: GenderRow;
  turnoutBy: TextPart[];
  ages: AgeView;
}

function wilsOf(govs: readonly Gov[], nat: boolean): DeepWil[] {
  const rows = govs
    .flatMap((g) => g.wils.map((w) => ({ g, w, t: turnout(w) })))
    .sort(
      (a, b) =>
        b.t - a.t ||
        regionOrder(a.g.apiId) - regionOrder(b.g.apiId) ||
        wilOrder(a.w.id) - wilOrder(b.w.id),
    );
  const ranks = ranksOf(rows, (r) => r.t);
  return rows.map(({ g, w, t }, i) => ({
    key: g.id + ':' + w.id,
    gov: g.id,
    name: w.name,
    sub: nat ? name(g) : '',
    rank: ranks[i]!,
    voted: w.voted,
    reg: w.reg,
    t,
    band: band(t),
  }));
}

export function deepView(
  g: Gov | null,
  govs: readonly Gov[],
  nat: National,
  rank: number | null,
): DeepView {
  const f = focusView(g, nat, rank),
    votes = f.rows.find((r) => r.id === 'votesCast')!,
    known = !!g || !nat.unread.includes('registered'),
    reg = g ? g.reg : nat.registered,
    wils = wilsOf(g ? [g] : govs, !g);
  return {
    key: f.key,
    name: f.name,
    t: f.t,
    band: f.band,
    reg: known ? reg : null,
    voted: f.voted,
    yet: known ? yetOf(reg, f.voted) : null,
    rank: f.rank,
    share: g ? f.share : null,
    wilTitle: t(g ? 'byWil' : 'ixWilT'),
    wilCount: wils.length,
    pods: [wils[1] ?? null, wils[0] ?? null, wils[2] ?? null],
    votes,
    turnoutBy: f.turnoutBy,
    ages: ageView({
      g,
      m: votes.m ?? 0,
      f: votes.f ?? 0,
      hours: g ? g.hours : nat.hours,
      ages: g ? g.ages : agesOf(govs),
    }),
  };
}
