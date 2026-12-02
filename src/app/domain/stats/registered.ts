import { num } from '../validate/figure';
import type { Counts } from './stats';

interface Unread {
  sexUnread?: true | undefined;
}
export const sexUnreadOf = (
  c: Partial<Counts> | null | undefined,
  prev?: Unread,
): true | undefined =>
  (!prev || prev.sexUnread) && (num(c?.m) === null || num(c?.f) === null) ? true : undefined;

export interface Registered {
  t: number;
  m: number | null;
  f: number | null;
}
export const registered = (c: Counts, p: Unread): Registered =>
  p.sexUnread ? { t: c.t, m: null, f: null } : c;
export const registeredOf = (p: Unread & { reg: number; regM: number; regF: number }): Registered =>
  registered({ t: p.reg, m: p.regM, f: p.regF }, p);
