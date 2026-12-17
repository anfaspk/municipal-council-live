export function tickerPages(widths: readonly number[], sep: number, room: number): number[][] {
  if (!widths.length || room <= 0) return [];
  const pages: number[][] = [];
  let page: number[] = [],
    used = 0;
  widths.forEach((w, i) => {
    if (page.length && used + sep + w > room) {
      pages.push(page);
      page = [];
    }
    used = page.length ? used + sep + w : w;
    page.push(i);
  });
  if (pages.length)
    for (let i = 0; i < page[0]! && used + sep + widths[i]! <= room; i++) {
      used += sep + widths[i]!;
      page.push(i);
    }
  pages.push(page);
  return pages;
}
