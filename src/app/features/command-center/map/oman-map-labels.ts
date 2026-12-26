import { clampLabelX, spreadTags, stepOff } from '../../../domain/geo/label-layout';
import { Point, projector, Size, unitsPerPx, ViewBox } from '../../../domain/geo/projection';
import { Gov } from '../../../domain/stats/stats';
import { MapNode } from './oman-map-build';
import { MapWilayat } from './oman-map-wilayat';

const COARSE = typeof matchMedia === 'function' ? matchMedia('(any-pointer: coarse)') : null;

export class MapLabels {
  size: Size = { width: 0, height: 0 };
  private readonly labSize = new WeakMap<Element, Size>();
  private readonly labAt = new WeakMap<HTMLElement, string>();
  private readonly off = new WeakMap<HTMLElement, Point>();
  private u = 0;

  constructor(private readonly host: HTMLElement) {}

  measure(entries: ResizeObserverEntry[]): boolean {
    let host = false;
    for (const e of entries) {
      const box = e.borderBoxSize[0]!;
      if (e.target === this.host) {
        host = true;
        this.size = { width: box.inlineSize, height: box.blockSize };
        this.host.classList.toggle('compact', box.blockSize > 0 && box.blockSize < 420);
      } else
        this.labSize.set(e.target, {
          width: Math.round(box.inlineSize),
          height: Math.round(box.blockSize),
        });
    }
    return host;
  }
  place(
    vb: ViewBox,
    govs: readonly Gov[],
    nodes: Record<string, MapNode>,
    wil: MapWilayat,
    dh: number,
  ): void {
    const { width: W, height: H } = this.size,
      project = projector(vb, this.size);
    const one = (lab: HTMLElement, ax: number, ay: number) => {
      const p = project(ax, ay),
        { width, height } = this.labSize.get(lab) ?? { width: 0, height: 0 },
        x = clampLabelX(p.x, width, W);
      return { lab, x, y: p.y, width, height, held: Math.abs(x - p.x) > 1 };
    };
    const labs = govs.flatMap((g) => {
      const n = nodes[g.id];
      if (!n) return [];
      const own = one(n.lab, n.ax, n.ay);
      return n.ex ? [own, one(n.ex.lab, n.ex.ax, n.ex.ay)] : [own];
    });
    stepOff(labs).forEach((l, i) => this.move(labs[i]!.lab, l.x, l.y));
    if (COARSE?.matches)
      this.units(wil.length ? wil.units(project, dh) : this.govUnits(project, govs, nodes));
    wil.trail(project, dh).forEach(({ lab, at }) => {
      const o = this.off.get(lab);
      if (o) this.move(lab, at.x + o.x, at.y + o.y);
    });
    if (!wil.length) return;
    const tags = wil.tags(project, dh, (e) => this.labSize.get(e)),
      from = tags.map((t) => ({ x: t.x, y: t.y + 12 }));
    spreadTags(tags, W, H).forEach((t, i) => {
      this.off.set(wil.label(i), { x: t.x - from[i]!.x, y: t.y - from[i]!.y });
      this.move(wil.label(i), t.x, t.y);
    });
  }
  private govUnits(
    project: (x: number, y: number) => { x: number; y: number },
    govs: readonly Gov[],
    nodes: Record<string, MapNode>,
  ): number {
    return govs.reduce((u, g) => {
      const n = nodes[g.id];
      return n ? Math.max(u, unitsPerPx(project, n.ax, n.ay)) : u;
    }, 0);
  }
  private units(u: number): void {
    if (u <= this.u && u > this.u * 0.95) return;
    this.u = u * 1.05;
    this.host.style.setProperty('--om-u', this.u.toFixed(4));
  }
  private move(lab: HTMLElement, x: number, y: number): void {
    const at = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
    if (this.labAt.get(lab) === at) return;
    this.labAt.set(lab, at);
    lab.style.translate = at;
  }
}
