import type { Gov } from '../../../domain/stats/stats';
import { type National, turnout, yetOf } from '../../../domain/stats/turnout';
import type { StatTone } from '../../../shared/ui/phone/stat-cards.component';


export const CARD_TONES: readonly StatTone[] = ['pop', 'reg', 'unr', 'vot'];

export interface CardFigure {
  tone: StatTone;
  value: number | null;
  of: number | null;
}
export function cardFigures(n: National): CardFigure[] {
  const known = (k: 'population' | 'registered') => (n.unread.includes(k) ? null : n[k]);
  return cardsFrom(known('population'), known('registered'), n.voted);
}
export function cardsFrom(
  pop: number | null,
  reg: number | null,
  voted: number | null,
): CardFigure[] {
  const unr = pop === null || reg === null || reg > pop ? null : pop - reg;
  return [
    { tone: 'pop', value: pop, of: null },
    { tone: 'reg', value: reg, of: reg === null ? null : pop },
    { tone: 'unr', value: unr, of: unr === null ? null : pop },
    { tone: 'vot', value: voted, of: reg },
  ];
}

export interface SexPair {
  m: number;
  f: number;
}
export function notVoted(n: National): SexPair | null {
  if (n.unread.includes('regM') || n.unread.includes('regF')) return null;
  return { m: yetOf(n.regM, n.votedM), f: yetOf(n.regF, n.votedF) };
}

export type TopBy = 'votes' | 'turnout';
export interface TopThree {
  rows: { gov: Gov; k: number }[];
  votes: number;
}
export function topThree(govs: readonly Gov[], by: TopBy): TopThree {
  const of = (g: Gov) => (by === 'votes' ? g.voted : turnout(g)),
    top = govs
      .filter((g) => g.voted > 0)
      .sort((a, b) => of(b) - of(a))
      .slice(0, 3),
    whole = by === 'votes' ? (top[0]?.voted ?? 1) : 100;
  return {
    rows: top.map((gov) => ({ gov, k: Math.min(1, of(gov) / whole) })),
    votes: top.reduce((sum, g) => sum + g.voted, 0),
  };
}

export interface CardsChoice {
  row: boolean;
  off: readonly StatTone[];
}
export const CARDS_DEFAULT: CardsChoice = { row: false, off: [] };
export function parseCards(raw: string | null | undefined): CardsChoice {
  try {
    const o = JSON.parse(raw ?? '') as { row?: unknown; off?: unknown } | null,
      list: readonly unknown[] = Array.isArray(o?.off) ? o.off : [],
      off = CARD_TONES.filter((t) => list.includes(t));
    return { row: o?.row === true, off: off.length < CARD_TONES.length ? off : [] };
  } catch {
    return CARDS_DEFAULT;
  }
}
export function toggleCard(c: CardsChoice, tone: StatTone): CardsChoice {
  const off = c.off.includes(tone) ? c.off.filter((t) => t !== tone) : [...c.off, tone];
  return off.length < CARD_TONES.length ? { ...c, off } : c;
}
