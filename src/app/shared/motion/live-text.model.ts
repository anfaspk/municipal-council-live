import { fmt, pctNum, unshape } from '../../domain/format';


const NUM = /[0-9\u0660-\u0669](?:[.,\u066B\u066C]?[0-9\u0660-\u0669])*/g;
const valueOf = (s: string): number => +unshape(s).replace(/,/g, '');

export function textMixer(a: string | null, b: string): ((k: number) => string) | null {
  const to = b.match(NUM) ?? [],
    from = a === null ? to.map(() => 0) : (a.match(NUM) ?? []).map(valueOf);
  if (from.length !== to.length) return null;
  const words = b.split(NUM),
    parts = to.map((s, i) => {
      const v = valueOf(s),
        x = from[i]!,
        share =
          /[.\u066B]/.test(s) || !Number.isInteger(x) || /^[%\u066A]/.test(words[i + 1] ?? '');
      return { s, x, v, write: share ? pctNum : fmt };
    });
  return (k) =>
    k >= 1
      ? b
      : words
          .map((w, i) => {
            const p = parts[i];
            return p ? w + (p.x === p.v ? p.s : p.write(p.x + (p.v - p.x) * k)) : w;
          })
          .join('');
}

export const hasNumber = (s: string): boolean => s.search(NUM) >= 0;
