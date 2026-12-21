import { GEO } from '../../../domain/geo/geo.data';
import { ViewBox } from '../../../domain/geo/projection';
import { Gov } from '../../../domain/stats/stats';
import { setMarkup, svgEl as el } from '../../../shared/ui/markup';
import { mapDefs } from './oman-map-defs';
import { EXCLAVE_LABEL, ExclaveLabel, LABEL_OFFSET, regionFill, wallFill } from './oman-map.model';
import { wilayatName } from '../../../domain/places/places';
import { wallRuns } from './oman-map-walls';
import { partsOf } from './oman-map-isles';

/** One path of side walls and its quads' base edges (see oman-map-walls.ts). */
export interface MapWall {
  el: SVGElement;
  e: number[];
}

export interface MapExclave {
  at: ExclaveLabel;
  ax: number;
  ay: number;
  lab: HTMLElement;
  lead: SVGElement;
}

export interface MapNode {
  h?: number;
  ax: number;
  ay: number;
  g: SVGElement;
  walls: SVGElement;
  wall: MapWall[];
  top: SVGElement;
  edge: SVGElement;
  raised: SVGElement[];
  lead?: SVGElement | undefined;
  lab: HTMLElement;
  nm: HTMLElement;
  pc: HTMLElement;
  ex?: MapExclave | undefined;
}
export interface MapDom {
  svg: SVGElement;
  layers: SVGElement[];
  grid: SVGElement;
  gReg: SVGElement;
  gWil: SVGElement;
  nodes: Record<string, MapNode>;
}

export function buildMap(
  tilt: HTMLElement,
  labels: HTMLElement,
  id: string,
  vb0: ViewBox,
  order: readonly Gov[],
): MapDom {
  const vb = vb0.join(' ');
  const layer = (cls: string, a: Record<string, string> = { 'aria-hidden': 'true' }) =>
    el('svg', { class: cls, viewBox: vb, preserveAspectRatio: 'xMidYMid meet', ...a }, tilt);
  const ground = layer('om-svg om-ground'),
    halo = layer('om-svg om-halo-layer');
  const svg = layer('om-svg', { role: 'group' });
  const defs = el('defs', null, svg);
  setMarkup(defs, mapDefs(id));
  const grid = defs.querySelector<SVGElement>('#' + id + '-grid')!;
  const ref = (k: string) => '#' + id + '-' + k,
    url = (k: string) => 'url(#' + id + '-' + k + ')';
  el('use', { href: ref('ol'), class: 'om-shadow', filter: url('soft') }, ground);
  el('use', { href: ref('ol'), class: 'om-halo', filter: url('glow') }, halo);
  el('use', { href: ref('ol'), class: 'om-rim' }, svg);
  const gReg = el('g', { class: 'om-regions' }, svg);
  const gTex = el('g', { class: 'om-tex', 'clip-path': url('clip') }, svg);
  const W = GEO.w + 20,
    H = GEO.h + 20;
  el('rect', { x: -10, y: -10, width: W, height: H, fill: url('grid'), class: 'om-grid' }, gTex);
  const gLead = el('g', { class: 'om-leads' }, svg);
  const gWil = el('g', { class: 'om-wils' }, svg);

  const nodes: Record<string, MapNode> = {};
  order.forEach((g) => {
    const grp = el('g', { class: 'rg', tabindex: 0, role: 'button', 'data-id': g.id }, gReg);
    const shape = { href: ref(g.id) };
    const { rs, isles } = partsOf(g.id);
    const fill = regionFill(g.id);
    if (isles) el('path', { class: 'isle', d: isles }, grp);
    const walls = el('g', { class: 'walls' }, grp);
    const wall = wallRuns(rs).map((r): MapWall => {
      const w = el('path', { class: 'wall' }, walls);
      w.style.fill = w.style.stroke = wallFill(fill, r.shade);
      return { el: w, e: r.e };
    });
    const top = el('use', { ...shape, class: 'top' }, grp);
    const edge = el('use', { ...shape, class: 'edge' }, grp);
    const [cx, cy] = GEO.g[g.id]!.c;
    const hit = el('circle', { class: 'hit', cx, cy }, grp);
    const lead = LABEL_OFFSET[g.id] ? el('path', { class: 'om-lead' }, gLead) : undefined;
    const lab = document.createElement('div'),
      nm = document.createElement('span'),
      pc = document.createElement('b');
    lab.className = 'om-lab';
    nm.className = 'nm';
    lab.append(nm, pc);
    labels.appendChild(lab);
    top.style.fill = fill;
    top.style.fillOpacity = '1.00';
    grp.style.setProperty('--rg', fill);
    lab.style.setProperty('--rg', fill);
    const raised = [top, edge, hit];
    const ex = exclave(g.id, gLead, labels, fill);
    nodes[g.id] = {
      ax: 0,
      ay: 0,
      g: grp,
      walls,
      wall,
      top,
      edge,
      raised,
      lead,
      lab,
      nm,
      pc,
      ex,
    };
  });
  return { svg, layers: [ground, halo, svg], grid, gReg, gWil, nodes };
}

function exclave(
  id: string,
  gLead: SVGElement,
  labels: HTMLElement,
  fill: string,
): MapExclave | undefined {
  const at = EXCLAVE_LABEL[id];
  if (!at) return undefined;
  const lead = el('path', { class: 'om-lead' }, gLead),
    lab = document.createElement('div'),
    nm = document.createElement('span');
  lab.className = 'om-lab om-ex';
  nm.className = 'nm';
  nm.textContent = wilayatName(at.wil);
  lab.append(nm);
  lab.style.setProperty('--rg', fill);
  labels.appendChild(lab);
  return { at, ax: 0, ay: 0, lab, lead };
}
