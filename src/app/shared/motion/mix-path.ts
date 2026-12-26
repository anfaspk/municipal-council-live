const r2 = (n: number): number => Math.round(n * 100) / 100;

const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
export function mixPath(a: string, b: string, k: number): string | null {
  if (a === b || k >= 1) return b;
  const na = a.match(NUM) ?? [],
    nb = b.match(NUM) ?? [];
  if (na.length !== nb.length || a.replace(NUM, '#') !== b.replace(NUM, '#')) return null;
  let i = 0;
  return b.replace(NUM, () => {
    const x = +na[i]!,
      y = +nb[i++]!;
    return String(r2(x + (y - x) * k));
  });
}
