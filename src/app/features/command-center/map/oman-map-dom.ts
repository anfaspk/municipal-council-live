
export function arrange(parent: Element, nodes: readonly Element[]): void {
  const stay = staying(
    Array.from(parent.children)
      .map((n) => nodes.indexOf(n))
      .filter((i) => i >= 0),
    nodes.findIndex((n) => n.contains(document.activeElement)),
  );
  for (let i = nodes.length - 1; i >= 0; i--)
    if (!stay.has(i)) parent.insertBefore(nodes[i]!, nodes[i + 1] ?? null);
}
export function staying(now: readonly number[], keep = -1): ReadonlySet<number> {
  const at = now.indexOf(keep),
    seq = at < 0 ? now : now.filter((v, i) => i === at || i < at === v < keep);
  let best: number[] = [];
  const runs: number[][] = [];
  seq.forEach((v, i) => {
    let run: number[] = [];
    for (let j = 0; j < i; j++) if (seq[j]! < v && runs[j]!.length > run.length) run = runs[j]!;
    runs.push([...run, v]);
    if (runs[i]!.length > best.length) best = runs[i]!;
  });
  return new Set(best);
}

export interface MapInput {
  drilled(): boolean;
  wilHot(): string | null;
  wilEmit(name: string | null): void;
  setHot(gid: string | null): void;
  pickWil(name: string): void;
  select(gid: string): void;
}
export function hoverWiring(svg: SVGElement, m: MapInput): void {
  const wp = (e: Event) => (e.target as Element).closest('.om-wp'),
    rg = (e: Event) => (e.target as Element).closest('.rg');
  let rest = '';
  const point = (e: PointerEvent) => {
    const at = e.clientX + ' ' + e.clientY;
    if (m.drilled()) rest = at;
    else if (at === rest) return;
    else rest = '';
    const w = wp(e);
    if (w) {
      m.wilEmit(w.getAttribute('data-w'));
      return;
    }
    if (m.drilled()) {
      if (m.wilHot()) m.wilEmit(null);
      return;
    }
    const g = rg(e);
    if (g) m.setHot(g.getAttribute('data-id'));
  };
  svg.addEventListener('pointerover', point);
  svg.addEventListener('pointermove', point);
  svg.addEventListener('pointerleave', () => {
    if (m.drilled()) {
      if (m.wilHot()) m.wilEmit(null);
      return;
    }
    m.setHot(null);
  });
  svg.addEventListener('focusin', (e) => {
    if (m.drilled()) return;
    const g = rg(e);
    if (g) m.setHot(g.getAttribute('data-id'));
  });
  svg.addEventListener('focusout', () => {
    if (m.drilled()) return;
    m.setHot(null);
  });
  svg.addEventListener('mousedown', (e) => {
    if (rg(e) || wp(e)) e.preventDefault();
  });
  svg.addEventListener('click', (e) => {
    const w = wp(e);
    if (w) {
      m.pickWil(w.getAttribute('data-w')!);
      return;
    }
    const g = rg(e);
    if (g) m.select(g.getAttribute('data-id')!);
  });
  svg.addEventListener('keydown', (e) => {
    const g = rg(e);
    if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      m.select(g.getAttribute('data-id')!);
    }
  });
}
