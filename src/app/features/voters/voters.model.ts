import { pctOf } from '../../domain/format';

export const colorOf = (id: number): string =>
  'var(--vc-' + (id >= 0 && id <= 6 ? id : ((((id - 1) % 6) + 6) % 6) + 1) + ')';

export const shareOf = (part: number | null, whole: number | null): string =>
  part === null || !whole ? '—' : pctOf(part, whole);

export function countAxis(max: number): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0] };
  const p = 10 ** Math.floor(Math.log10(max)),
    step = [0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => max / s <= 5)!,
    top = Math.ceil(max / step) * step,
    ticks: number[] = [];
  for (let n = 0; n <= top + step / 2; n += step) ticks.push(Math.round(n));
  return { top, ticks };
}

export const spanOf = (a: number, b: number): { from: number; to: number } =>
  a <= b ? { from: a, to: b } : { from: b, to: a };
