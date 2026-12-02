
export function everyHour(hours: readonly { h: number; v: number }[]): { h: number; v: number }[] {
  const by = new Map(hours.filter((x) => x.v > 0).map((x) => [x.h, x.v])),
    at = [...by.keys()],
    from = Math.min(...at);
  return at.length
    ? Array.from({ length: Math.max(...at) - from + 1 }, (_, i) => ({
        h: from + i,
        v: by.get(from + i) ?? 0,
      }))
    : [];
}
