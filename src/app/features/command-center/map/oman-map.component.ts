import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { t } from '../../../core/i18n/i18n';
import { TurnoutStore } from '../../../data/turnout.store';
import { ScreenUpdates } from '../../screens/screen-updates';
import { TILT_CSS } from '../../../domain/geo/projection';
import { FrameHandle, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { restartAnimation } from '../../../shared/motion/restart-animation';
import { tween } from '../../../shared/motion/tween';
import { uid } from '../../../shared/ui/uid';
import { name, pct } from '../../../domain/format';
import { GEO } from '../../../domain/geo/geo.data';
import { Gov } from '../../../domain/stats/stats';
import { band, bandFill, turnout } from '../../../domain/stats/turnout';
import { CommandCenterState } from '../command-center.state';
import { guard } from '../../../core/log/log';
import { MapWilayat } from './oman-map-wilayat';
import { buildMap, MapDom, MapNode } from './oman-map-build';
import { MapExtrusion, MapFigures } from './oman-map-motion';
import { cameraPath, easeCamera } from './oman-map-camera';
import { FADED, MapZoom } from './oman-map-zoom';
import { wallPath } from './oman-map-walls';
import { MapLabels } from './oman-map-labels';
import { arrange, hoverWiring } from './oman-map-dom';
import * as M from './oman-map.model';
import { listSep } from '../../../domain/locale';

const DRILL_MS = 1100;

@Component({
  selector: '.map-stage',
  host: { class: 'mj-map mj-omap' },
  template:
    '<div class="om-tilt"></div><div class="om-labels" aria-hidden="true"></div><div class="om-wlabels" aria-hidden="true"></div>',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OmanMapComponent implements AfterViewInit {
  private readonly state = inject(CommandCenterState);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly frames = inject(FrameLoop);
  private readonly stats = inject(TurnoutStore);
  private readonly updates = inject(ScreenUpdates);
  private readonly id = uid('om');
  private govs: Gov[] = this.stats.govs().filter((g) => GEO.g[g.id]);
  private nodes: Record<string, MapNode> = {};
  private readonly motion = new MapExtrusion(
    this.frames,
    () => this.layout(),
    () => this.govs.map((g) => g.id),
  );
  private readonly figures = new MapFigures(this.frames, () => {
    this.govs.forEach((g) => this.write(g));
    this.layout();
  });
  private current: string | null = null;
  private pin: string | null = null;
  private order: Gov[] = [];
  private svg!: SVGElement;
  private labels!: HTMLElement;
  private gReg!: SVGElement;
  private built = false;
  private ro?: ResizeObserver;
  private readonly tags = new MapLabels(this.host);
  private readonly VB0 = M.mapViewBox0(GEO.w, GEO.h);
  private vb: M.MapViewBox = [...this.VB0];
  private zs = 1;
  private drillId: string | null = null;
  private zoom!: MapZoom;
  private zoomTw: FrameHandle | null = null;
  private zooming = false;
  private zkId: string | null = null;
  private wil!: MapWilayat;
  private grid!: MapDom['grid'];

  constructor() {
    effect(() => {
      const p = this.state.pinned();
      untracked(() => {
        if (this.built) {
          this.drill(p);
          this.setPinned(p);
        }
      });
    });
    effect(() => {
      const h = this.state.hot();
      untracked(() => {
        if (this.built) this.setHot(h, false);
      });
    });
    effect(() => {
      const n = this.state.wilHot();
      untracked(() => {
        if (this.built) this.setWilHot(n);
      });
    });
    effect(() => {
      const n = this.state.wilSel();
      untracked(() => {
        if (this.built) this.setWil(n);
      });
    });
    this.destroyRef.onDestroy(() => {
      this.ro?.disconnect();
      this.zoomTw?.stop();
      this.figures.stop();
      if (this.built) this.wil.destroy();
    });
  }

  ngAfterViewInit(): void {
    this.build();
    this.updates.map.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((e) => {
      if (e.type !== 'change' && e.type !== 'resume') return;
      this.update(this.stats.govs());
      if (e.type === 'change') this.pulse(e.id);
      const g = this.drillId && this.stats.gov(this.drillId);
      if (g && (e.type === 'resume' || e.id === this.drillId)) this.setWilData(M.wilPoints(g));
    });
  }

  private build(): void {
    const host = this.host,
      id = this.id,
      govs = this.govs;
    this.order = govs.slice().sort((a, b) => GEO.g[a.id]!.c[1] - GEO.g[b.id]!.c[1]);
    const tilt = host.querySelector<HTMLElement>('.om-tilt')!;
    this.labels = host.querySelector<HTMLElement>('.om-labels')!;
    const dom = buildMap(tilt, this.labels, id, this.VB0, this.order);
    ({ svg: this.svg, grid: this.grid, gReg: this.gReg, nodes: this.nodes } = dom);
    const svg = dom.svg;
    this.zoom = new MapZoom({ host, svg, labels: this.labels, under: dom.under });
    this.wil = new MapWilayat(
      dom.gWil,
      host.querySelector<HTMLElement>('.om-wlabels')!,
      () => this.ro,
      this.frames,
    );
    this.order.forEach((g) => this.motion.add(g.id));
    this.count();
    govs.forEach((g) => guard('map ' + g.id, () => this.paint(g)));
    tilt.style.transform = TILT_CSS;
    this.tags.size = { width: host.offsetWidth, height: host.offsetHeight };
    this.ro = new ResizeObserver((entries) => this.resized(entries));
    this.ro.observe(host);
    this.order.forEach((g) => {
      const n = this.nodes[g.id]!;
      this.ro!.observe(n.lab);
      if (n.ex) this.ro!.observe(n.ex.lab);
    });
    this.layout();
    hoverWiring(svg, {
      drilled: () => !!this.drillId || this.zooming,
      wilHot: () => this.wil.hot,
      wilEmit: (n) => this.wilEmit(n),
      setHot: (gid) => this.setHot(gid, true),
      pickWil: (n) => this.state.pickWil(n),
      select: (gid) => this.state.open(gid),
    });
    this.built = true;
    if (this.state.hot()) this.setHot(this.state.hot(), false);
    if (this.state.pinned()) this.drill(this.state.pinned());
    if (this.state.pinned()) this.setPinned(this.state.pinned());
  }

  private paint(g: Gov): void {
    const n = this.nodes[g.id];
    if (!n) return;
    const p = turnout(g),
      b = band(p),
      hot = g.id === this.current,
      pinned = g.id === this.pin;
    n.g.setAttribute('class', M.regionClass(b, hot, pinned));
    n.lab.className = M.labelClass(b, hot, pinned, !!M.LABEL_OFFSET[g.id]);
    if (n.ex) n.ex.lab.className = M.labelClass(b, hot, pinned, true) + ' om-ex';
    /* the full-screen map paints by turnout band from this (map-full/styles/_map.scss) */
    const fill = bandFill(p);
    n.g.style.setProperty('--bf', fill);
    n.lab.style.setProperty('--bf', fill);
    n.nm.textContent = name(g);
    this.write(g);
    n.g.setAttribute('aria-label', name(g) + listSep() + pct(p) + listSep() + t(b));
  }

  private shown(g: Gov): number {
    return this.figures.get(g.id) ?? turnout(g);
  }
  private write(g: Gov): void {
    const n = this.nodes[g.id];
    if (n) n.pc.textContent = pct(this.shown(g));
  }
  private count(): void {
    this.figures.set(Object.fromEntries(this.govs.map((g) => [g.id, turnout(g)])));
  }

  private layout(): void {
    this.govs.forEach((g) => {
      const n = this.nodes[g.id];
      if (!n) return;
      const c = GEO.g[g.id]!.c,
        h =
          (M.extrusion(this.shown(g)) * this.motion.ext[g.id]! + this.motion.hov[g.id]! * 10) /
          this.zs;
      const off = M.labelOffset(g.id);
      n.ax = c[0] + off[0];
      n.ay = c[1] + off[1] - h;
      if (n.ex) {
        const { at, off } = n.ex.at;
        n.ex.ax = at[0] + off[0];
        n.ex.ay = at[1] + off[1] - h;
      }
      if (h === n.h) return;
      if (n.ex) n.ex.lead.setAttribute('d', M.leadPath(n.ex.at.at, h, n.ex.ax, n.ex.ay));
      if (n.h === undefined || h > 0.4 !== n.h > 0.4) n.walls.style.display = h > 0.4 ? '' : 'none';
      n.h = h;
      if (h > 0.4) for (const w of n.wall) w.el.setAttribute('d', wallPath(w.e, h));
      const top = 'translate(0 ' + (-h).toFixed(2) + ')';
      for (const e of n.raised) e.setAttribute('transform', top);
      if (n.lead) n.lead.setAttribute('d', M.leadPath(c, h, n.ax, n.ay));
    });
    this.wil.layout(this.nodes[this.zkId!]?.h || 0, this.zs);
    this.placeLabels();
  }

  private resized(entries: ResizeObserverEntry[]): void {
    if (this.tags.measure(entries) && this.drillId && !this.zooming) {
      this.vb = this.vbFor(this.drillId);
      this.applyVB();
      this.layout();
    } else this.placeLabels();
  }
  private placeLabels(): void {
    const dh = this.nodes[this.zkId!]?.h || 0;
    this.tags.place(this.vb, this.govs, this.nodes, this.wil, dh);
  }

  private vbFor(gid: string | null): M.MapViewBox {
    const g = gid ? GEO.g[gid] : undefined;
    return M.drillViewBox(
      this.VB0,
      g ? g.b : null,
      (GEO.wilPt[gid!] || []).map((w) => w.c),
    );
  }
  private applyVB(): void {
    this.svg.setAttribute('viewBox', this.vb.map((x) => x.toFixed(2)).join(' '));
    this.zs = Math.max(1, M.zoomOf(this.vb, this.VB0, this.tags.size));
    const k = (1 / this.zs).toFixed(4);
    this.grid.setAttribute('patternTransform', 'scale(' + k + ')');
    /* the full-screen map's outline and glow keep their size through the zoom */
    if (this.zkId) this.nodes[this.zkId]!.g.style.setProperty('--zk', k);
  }
  private wilEmit(n: string | null): void {
    if (n === this.wil.hot) return;
    this.setWilHot(n);
    this.state.wilHot.set(n);
  }

  private drill(gid: string | null): void {
    const gov = gid ? this.stats.gov(gid) : null,
      same = gid === this.drillId || (!!gid && !this.nodes[gid]),
      into = !!gid;
    if (!same) this.wil.leave();
    if (gov) this.setWilData(M.wilPoints(gov));
    if (same) return;
    const path = cameraPath([...this.vb], this.vbFor(gid), this.tags.size);
    this.unlight();
    this.drillId = gid;
    if (gid) this.raise((this.zkId = gid));
    this.zoom.start(into);
    this.wil.build(gid);
    this.motion.flatten(gid, DRILL_MS, easeCamera);
    this.zoomTw?.stop();
    this.zooming = true;
    this.zoomTw = tween(
      this.frames,
      DRILL_MS,
      (t) => {
        const k = easeCamera(t);
        path(this.vb, k);
        this.applyVB();
        if (t > FADED) this.wil.clear();
        this.zoom.step(into, k);
        this.layout();
      },
      () => {
        this.zooming = false;
        this.zoom.end(into);
        if (into) return;
        this.zkId = null;
        this.restack();
        this.setHot(this.state.hot(), false);
      },
      (t) => t,
    );
  }
  private setWilData(rows: M.WilPoint[]): void {
    this.wil.setData(rows);
    this.placeLabels();
  }
  private setWilHot(n: string | null): void {
    this.wil.hot = n || null;
    this.wil.paint();
  }
  private setWil(n: string | null): void {
    this.wil.sel = n || null;
    this.wil.paint();
    this.placeLabels();
  }

  private raise(gid: string): void {
    const g = this.nodes[gid]!.g;
    arrange(this.gReg, [...Array.from(this.gReg.children).filter((n) => n !== g), g]);
  }
  private restack(): void {
    arrange(
      this.gReg,
      this.order.map((g) => this.nodes[g.id]!.g),
    );
  }

  private unlight(): void {
    const n = this.nodes[this.current!];
    if (!n) return;
    n.g.classList.remove('is-hot');
    n.lab.classList.remove('is-hot');
    this.svg.classList.remove('has-hot');
    this.labels.classList.remove('has-hot');
    this.motion.lift(this.current!, 0);
    this.current = null;
  }
  private setHot(gid: string | null, doEmit: boolean): void {
    if (gid && this.zooming && !this.drillId) return;
    if (this.current === gid || (gid && !this.nodes[gid])) return;
    const nodes = this.nodes;
    this.unlight();
    this.current = gid;
    if (gid) {
      this.svg.classList.add('has-hot');
      this.labels.classList.add('has-hot');
      nodes[gid]!.g.classList.add('is-hot');
      nodes[gid]!.lab.classList.add('is-hot');
      this.motion.lift(gid, 1);
      this.raise(gid);
    } else this.restack();
    this.motion.flatten(gid);
    if (doEmit) this.state.setHot(gid);
  }
  private setPinned(gid: string | null): void {
    this.pin = gid;
    this.govs.forEach((g) => guard('map ' + g.id, () => this.paint(g)));
  }
  private update(g: Gov[]): void {
    this.govs = g.filter((x) => GEO.g[x.id]);
    this.count();
    this.govs.forEach((x) => guard('map ' + x.id, () => this.paint(x)));
    this.layout();
  }
  private pulse(gid: string): void {
    const n = this.nodes[gid];
    if (!n || reducedMotion()) return;
    restartAnimation(n.top, 'flash');
    restartAnimation(n.lab, 'flash');
    if (n.ex) restartAnimation(n.ex.lab, 'flash');
  }
}
