export function offIn(el: HTMLElement | null, anc: HTMLElement): [number, number] {
  let x = 0,
    y = 0;
  while (el && el !== anc) {
    x += el.offsetLeft;
    y += el.offsetTop;
    el = el.offsetParent as HTMLElement | null;
  }
  return [x, y];
}
