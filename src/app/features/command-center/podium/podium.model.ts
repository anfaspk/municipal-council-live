import { fmt, name } from '../../../domain/format';
import { regionOrder, wilOrder } from '../../../domain/places/places';
import { Gov } from '../../../domain/stats/stats';
import { Band, band, turnout } from '../../../domain/stats/turnout';

export interface PodItem {
  id: string;
  rank: number;
  name: string;
  sub: string;
  v: number;
  lat?: boolean;
}
export interface PodView {
  key: string;
  items: PodItem[];
  animate: boolean;
  lead: number;
  gov: { name: string; band: Band } | null;
}
export function podiumView(govs: readonly Gov[], g: Gov | null, animate: boolean): PodView {
  const items: PodItem[] = g
    ? g.wils
        .slice()
        .sort((a, b) => wilOrder(a.id) - wilOrder(b.id))
        .map((r) => ({
          id: g.id + ':' + r.id,
          rank: 0,
          name: r.name,
          sub: fmt(r.voted) + ' / ' + fmt(r.reg),
          v: turnout(r),
          lat: true,
        }))
        .sort((a, b) => b.v - a.v)
        .slice(0, 5)
    : govs
        .slice()
        .sort((a, b) => turnout(b) - turnout(a) || regionOrder(a.apiId) - regionOrder(b.apiId))
        .slice(0, 5)
        .map((x) => ({
          id: x.id,
          rank: 0,
          name: name(x),
          sub: '',
          v: turnout(x),
        }));
  items.forEach((it, rank) => {
    it.rank = rank;
  });
  return {
    key: g?.id ?? 'nat',
    items,
    animate,
    lead: items[0]?.v || 1,
    gov: g ? { name: name(g), band: band(turnout(g)) } : null,
  };
}
