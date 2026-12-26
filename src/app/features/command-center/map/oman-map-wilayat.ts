import { pct } from '../../../domain/format';
import { GEO } from '../../../domain/geo/geo.data';
import { Tag } from '../../../domain/geo/label-layout';
import { Point, unitsPerPx } from '../../../domain/geo/projection';
import { band } from '../../../domain/stats/turnout';
import { FrameLoop } from '../../../shared/motion/frame-loop.service';
import { svgEl } from '../../../shared/ui/markup';
import { MapFigures } from './oman-map-motion';
import { WilPoint } from './oman-map.model';

interface WilNode {
  i: number;
  n: string;
  c: [number, number];
  g: SVGElement;
  stem: SVGElement;
  ring: SVGElement;
  halo: SVGElement;
  core: SVGElement;
  hit: SVGElement;
  lab: HTMLElement;
  nm: HTMLElement;
  pc: HTMLElement;
}

export class MapWilayat {
  private wil: WilNode[] = [];
  private gone: WilNode[] = [];
  private readonly figures: MapFigures;
  private data: Record<number, WilPoint> = {};
  hot: string | null = null;
  sel: string | null = null;

  constructor(
    private readonly points: SVGElement,
    private readonly labels: HTMLElement,
    private readonly ro: () => ResizeObserver | undefined,
    frames: FrameLoop,
  ) {
    this.figures = new MapFigures(frames, () => this.write());
  }

  get length(): number {
    return this.wil.length;
  }
  leave(): void {
    this.wil.forEach((w) => {
      this.ro()?.unobserve(w.lab);
      w.g.classList.add('is-gone');
    });
    this.gone.push(...this.wil);
    this.wil = [];
    this.hot = null;
    this.sel = null;
  }
  clear(): void {
    this.gone.forEach((w) => {
      w.g.remove();
      w.lab.remove();
    });
    this.gone = [];
  }
  destroy(): void {
    this.figures.stop();
  }
  build(gid: string | null): void {
    if (!gid) return;
    (GEO.wilPt[gid] || []).forEach((p, i) => {
      const n = this.data[p.i]?.name ?? String(p.i);
      const g = svgEl(
          'g',
          { class: 'om-wp', 'data-w': n, tabindex: -1, style: '--j:' + i },
          this.points,
        ),
        x = p.c[0].toFixed(2);
      const stem = svgEl('line', { class: 'stem', x1: x, x2: x }, g),
        ring = svgEl('circle', { class: 'ring', cx: x }, g),
        halo = svgEl('circle', { class: 'halo', cx: x }, g),
        core = svgEl('circle', { class: 'core', cx: x }, g),
        hit = svgEl('circle', { class: 'hit', cx: x }, g);
      const lab = document.createElement('div'),
        nm = document.createElement('span'),
        pc = document.createElement('b');
      nm.className = 'nm';
      lab.append(nm, pc);
      lab.className = 'om-wl';
      lab.style.setProperty('--j', String(i));
      lab.setAttribute('data-w', n);
      this.labels.appendChild(lab);
      this.ro()?.observe(lab);
      this.wil.push({ i: p.i, n, c: p.c, g, stem, ring, halo, core, hit, lab, nm, pc });
    });
    this.paint();
    this.write();
  }
  paint(): void {
    this.wil.forEach((w) => {
      const d = this.data[w.i],
        t = d ? d.t : null,
        b = t == null ? 'mid' : band(t),
        st = (w.n === this.hot ? ' is-hot' : '') + (w.n === this.sel ? ' is-sel' : '');
      w.g.setAttribute('class', 'om-wp ' + b + st);
      w.lab.className = 'om-wl ' + b + st;
      if (w.nm.textContent !== w.n) w.nm.textContent = w.n;
      w.pc.hidden = t == null;
    });
  }
  private write(): void {
    this.wil.forEach((w) => {
      const t = this.figures.get(w.i);
      if (t !== undefined) w.pc.textContent = pct(t);
    });
  }
  setData(rows: readonly WilPoint[]): void {
    this.data = {};
    rows.forEach((r) => {
      this.data[r.id] = r;
    });
    this.wil.forEach((w) => {
      const d = this.data[w.i];
      if (d && d.name !== w.n) {
        w.n = d.name;
        w.g.setAttribute('data-w', d.name);
        w.lab.setAttribute('data-w', d.name);
      }
    });
    this.paint();
    this.figures.set(Object.fromEntries(rows.map((r) => [r.id, r.t])));
    this.write();
  }
  layout(dh: number, zs: number): void {
    [...this.wil, ...this.gone].forEach((w) => {
      const y = (w.c[1] - dh).toFixed(2);
      w.core.setAttribute('cy', y);
      w.hit.setAttribute('cy', y);
      w.halo.setAttribute('cy', y);
      w.ring.setAttribute('cy', y);
      w.stem.setAttribute('y1', y);
      w.stem.setAttribute('y2', (w.c[1] - dh - 14 / zs).toFixed(2));
      w.core.setAttribute('r', (3.4 / zs).toFixed(3));
      w.halo.setAttribute('r', (7.5 / zs).toFixed(3));
      w.ring.setAttribute('r', (11 / zs).toFixed(3));
    });
  }
  tags(
    project: (x: number, y: number) => { x: number; y: number },
    dh: number,
    size: (e: Element) => { width: number; height: number } | undefined,
  ): Tag[] {
    return this.wil.map((w) => {
      const p = project(w.c[0], w.c[1] - dh),
        sz = size(w.lab);
      return { x: p.x, y: p.y - 12, width: sz?.width ?? 0, height: sz?.height ?? 0 };
    });
  }
  units(project: (x: number, y: number) => Point, dh: number): number {
    return this.wil.reduce((u, w) => Math.max(u, unitsPerPx(project, w.c[0], w.c[1] - dh)), 0);
  }
  trail(project: (x: number, y: number) => Point, dh: number): { lab: HTMLElement; at: Point }[] {
    return this.gone.map((w) => ({ lab: w.lab, at: project(w.c[0], w.c[1] - dh) }));
  }
  label(i: number): HTMLElement {
    return this.wil[i]!.lab;
  }
}
