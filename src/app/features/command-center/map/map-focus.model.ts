import { t, TextPart, tParts } from '../../../core/i18n/i18n';
import { fmt, name, pct, pctNum, pts } from '../../../domain/format';
import { Gov } from '../../../domain/stats/stats';
import { Band, band, National, turnout, yetOf } from '../../../domain/stats/turnout';
import { ringGeom } from '../../../shared/ui/marks';
import { listSep } from '../../../domain/locale';

export interface GenderRow {
  id: 'registered' | 'votesCast' | 'notVoted';
  label: string;
  m: number | null;
  f: number | null;
  total: number;
  pm: number | null;
  pf: number | null;
  cls: string;
  totCls: string;
  aria: string;
}
export interface FocusView {
  key: string;
  name: string;
  alt: string;
  t: number;
  voted: number;
  band: Band;
  rank: number | null;
  micro: string;
  big: string;
  share: number;
  ring: ReturnType<typeof ringGeom>;
  vsNat: { up: boolean; text: string } | null;
  nat: number;
  gap: { text: string; who: string };
  rows: GenderRow[];
  turnoutBy: TextPart[];
}

function genderRow(
  id: GenderRow['id'],
  m: number | null,
  f: number | null,
  total: number,
  cls = '',
  totCls = '',
): GenderRow {
  const label = t(id === 'votesCast' ? 'focusVoted' : id);
  const both = (m ?? 0) + (f ?? 0),
    part = (n: number | null) => (n === null || !both ? null : (n / both) * 100),
    pm = part(m),
    pf = part(f),
    says = (n: number | null, p: number | null) =>
      (n === null ? '—' : fmt(n)) + ' (' + (p === null ? '—' : pct(p)) + ')';
  const aria =
    t(id === 'votesCast' ? 'gpVoted' : id) +
    ': ' +
    t('male') +
    ' ' +
    says(m, pm) +
    listSep() +
    t('female') +
    ' ' +
    says(f, pf) +
    listSep() +
    t('total') +
    ' ' +
    fmt(total);
  return { id, label, m, f, total, pm, pf, cls, totCls, aria };
}

export function focusView(g: Gov | null, nat: National, rank: number | null): FocusView {
  const s = g
    ? {
        key: g.id,
        name: name(g),
        alt: '',
        t: turnout(g),
        voted: g.voted,
        reg: g.reg,
        sexes: !g.sexUnread,
        regM: g.regM,
        regF: g.regF,
        votedM: g.votedM,
        votedF: g.votedF,
        share: nat.voted ? (g.voted / nat.voted) * 100 : 0,
        rank,
      }
    : {
        key: 'nat',
        name: t('national'),
        alt: t('allGovs'),
        t: nat.turnout,
        voted: nat.voted,
        reg: nat.registered,
        sexes: !nat.unread.includes('regM') && !nat.unread.includes('regF'),
        regM: nat.regM,
        regF: nat.regF,
        votedM: nat.votedM,
        votedF: nat.votedF,
        share: 100,
        rank: null,
      };
  const known = (n: number) => (s.sexes ? n : null),
    by = (voted: number, reg: number) => (s.sexes ? pct(reg ? (voted / reg) * 100 : 0) : '—');
  const delta = s.t - nat.turnout,
    gap = s.voted ? ((s.votedM - s.votedF) / s.voted) * 100 : 0;
  return {
    key: s.key,
    name: s.name,
    alt: s.alt,
    t: s.t,
    voted: s.voted,
    band: band(s.t),
    rank: s.rank,
    micro: t(g ? 'focusGov' : 'focus'),
    big: pctNum(s.t),
    share: s.share,
    ring: ringGeom(s.t, 54, 5),
    vsNat: g
      ? {
          up: delta >= 0,
          text: pts(delta) + ' ' + t('pts') + ' ' + t('vsNat'),
        }
      : null,
    nat: nat.turnout,
    gap: { text: pts(gap), who: gap >= 0 ? 'male' : 'female' },
    rows: [
      genderRow('registered', known(s.regM), known(s.regF), s.reg),
      genderRow('votesCast', s.votedM, s.votedF, s.voted, '', 'v1'),
      genderRow(
        'notVoted',
        known(yetOf(s.regM, s.votedM)),
        known(yetOf(s.regF, s.votedF)),
        yetOf(s.reg, s.voted),
        'nv',
      ),
    ],
    turnoutBy: tParts('turnoutBy', { m: by(s.votedM, s.regM), f: by(s.votedF, s.regF) }, [
      'm',
      'f',
    ]),
  };
}
