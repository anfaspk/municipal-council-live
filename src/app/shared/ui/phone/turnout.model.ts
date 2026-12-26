export const TICKS = 60;
const OUT = 48,
  IN = 40.5;

export function litTicks(k: number, of = TICKS): number {
  if (!(k > 0)) return 0;
  if (k >= 1) return of;
  return Math.min(of - 1, Math.max(1, Math.round(k * of)));
}

export function ringTicks(k: number): { on: string; off: string } {
  const lit = litTicks(k);
  let on = '',
    off = '';
  for (let i = 0; i < TICKS; i++) {
    const a = (2 * Math.PI * i) / TICKS,
      at = (r: number) =>
        (50 + r * Math.sin(a)).toFixed(1) + ' ' + (50 - r * Math.cos(a)).toFixed(1),
      line = 'M' + at(IN) + 'L' + at(OUT);
    if (i < lit) on += line;
    else off += line;
  }
  return { on, off };
}

export interface TurnoutFigs {
  t: number | null;
  part: number | null;
  whole: number | null;
}
