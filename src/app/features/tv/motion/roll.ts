import type { FrameHandle, FrameLoop, FrameScope } from '../../../shared/motion/frame-loop.service';
import { Piece, piecesOf, RollCell, rollCells } from './roll.model';
import { TV_LIVE_CSS, TV_LIVE_MS } from './tv-live';

interface Spots {
  mid: Map<string, number>;
  width: number;
  left: number;
  next: number;
}
const ROLLING = 'tv-rolling';
const SVG = 'http://www.w3.org/2000/svg';
const OVER = 0.15;

export class Roll {
  private job: FrameHandle | null = null;
  private target: string | null = null;
  private anims: Animation[] = [];
  private extra: Element | null = null;
  private own = 0;
  private dir = 'ltr';

  constructor(
    private readonly el: Element,
    private readonly frames: FrameLoop,
    private readonly scope: FrameScope,
    private readonly after = false,
  ) {}

  to(text: string): void {
    this.finish();
    const from = this.el.textContent.trim();
    if (from === text) return;
    this.target = text;
    let old: Spots | null = null,
      line = 0;
    const watch = this.frames.add({ paused: () => this.finish() }, this.scope);
    let step: FrameHandle;
    const start = () => {
      step = this.frames.once(
        {
          read: () => {
            old = this.spots(this.el, from);
            line = this.line();
          },
          write: () => {
            if (!old || !line) return this.finish();
            const cells = rollCells(from, text),
              stage = this.build(cells, text, old, line),
              was = old;
            let now: Spots | null = null;
            step = this.frames.once(
              {
                read: () => (now = this.spots(stage.text, text)),
                write: () => {
                  if (!now) return this.finish();
                  const next = now;
                  if (!stage.box) return this.play(cells, stage, was, next);
                  stage.box.style.width = next.width + 'px';
                  laidOut(stage.box, {
                    read: () => Object.assign(next, this.edges(stage.box!)),
                    write: () => this.play(cells, stage, was, next),
                  });
                },
              },
              this.scope,
            );
          },
        },
        this.scope,
      );
    };
    const wait = (n: number): void => {
      if (n) step = this.frames.once({ write: () => wait(n - 1) }, this.scope);
      else start();
    };
    wait(this.svg ? 2 : 0);
    this.job = {
      stop: () => {
        step?.stop();
        watch.stop();
      },
    };
  }

  finish(): void {
    this.job?.stop();
    this.job = null;
    this.anims.forEach((a) => a.cancel());
    this.anims = [];
    this.extra?.remove();
    this.extra = null;
    if (this.target === null) return;
    const box = this.el.querySelector('.tv-roll');
    if (box) forget(box);
    this.el.removeAttribute('visibility');
    this.el.classList.remove(ROLLING);
    this.el.textContent = this.target;
    this.target = null;
  }

  private get svg(): SVGTextElement | null {
    return this.el instanceof SVGElement ? (this.el as SVGTextElement) : null;
  }

  private line(): number {
    const s = getComputedStyle(this.el),
      size = parseFloat(s.fontSize);
    if (
      typeof this.el.animate !== 'function' ||
      s.visibility === 'hidden' ||
      !this.el.getClientRects().length
    )
      return 0;
    this.dir = s.direction;
    this.own = parseFloat(s.lineHeight) || size * 1.2;
    return Math.max(size * 1.2, this.svg ? 0 : this.own);
  }

  private spots(el: Element, text: string): Spots | null {
    const pieces = piecesOf(text);
    if (el instanceof SVGElement) return svgSpots(el, pieces);
    const s = htmlSpots(el, pieces);
    return s && { ...s, ...this.edges(el) };
  }

  private edges(el: Element): { left: number; next: number } {
    const row = rowOf(this.el),
      k = scaleOf(row),
      from = row?.getBoundingClientRect().left ?? 0,
      range = document.createRange();
    range.selectNodeContents(el);
    const text = el.classList.contains('tv-roll') ? el : range,
      next = this.after ? this.el.nextElementSibling : null;
    return {
      left: (text.getBoundingClientRect().left - from) / k,
      next: next ? (next.getBoundingClientRect().left - from) / k : 0,
    };
  }

  private build(cells: RollCell[], text: string, old: Spots, line: number): Stage {
    const svg = this.svg;
    this.el.textContent = svg ? text : '';
    if (svg) {
      svg.setAttribute('visibility', 'hidden');
      const box = document.createElementNS(SVG, 'svg'),
        style = document.createElementNS(SVG, 'g'),
        y = Number(svg.getAttribute('y')),
        pad = line * 1.5,
        left = Math.min(...old.mid.values()) - pad;
      box.setAttribute('x', String(left));
      box.setAttribute('width', String(Math.max(...old.mid.values()) + pad - left));
      box.setAttribute('y', String(y - line * (0.8 + OVER / 2)));
      box.setAttribute('height', String(line * (1 + OVER)));
      box.setAttribute('aria-hidden', 'true');
      style.setAttribute('class', svg.getAttribute('class') ?? '');
      style.setAttribute('font-size', getSize(svg));
      box.append(style);
      const base = line * (0.8 + OVER / 2);
      const nodes = cells.map((c) => {
        const g = document.createElementNS(SVG, 'g'),
          t = document.createElementNS(SVG, 'text');
        c.lines.forEach((s, i) => {
          const row = document.createElementNS(SVG, 'tspan');
          row.setAttribute('x', '0');
          row.setAttribute('y', String(base + i * line));
          row.textContent = s;
          t.append(row);
        });
        g.append(t);
        style.append(g);
        return g;
      });
      const at = (c: RollCell, x: number, row: number) =>
        `translate(${x - left}px, ${-row * line}px)`;
      cells.forEach((c, i) => {
        const x = c.was ? old.mid.get(c.key) : undefined;
        nodes[i]!.style.transform = at(c, x ?? 0, c.from);
        if (x === undefined) nodes[i]!.style.opacity = '0';
      });
      svg.after(box);
      this.extra = box;
      return { text: svg, box: null, nodes, at };
    }
    const box = part('tv-roll'),
      real = part('tv-roll-t'),
      over = part('tv-roll-o');
    real.textContent = text;
    over.setAttribute('aria-hidden', 'true');
    over.dir = 'ltr';
    over.style.setProperty('--step', line + 'px');
    over.style.setProperty('--dir', this.dir);
    over.style.setProperty('--line', this.own + 'px');
    box.style.width = old.width + 'px';
    const at = (c: RollCell, x: number, row: number) =>
      `translate(calc(${x}px - 50%), ${-row * line}px)`;
    const nodes = cells.map((c) => {
      const n = part('tv-roll-c'),
        x = c.was ? old.mid.get(c.key) : undefined;
      n.dataset['s'] = c.lines.join('\n');
      n.style.transform = at(c, x ?? 0, c.from);
      if (x === undefined) n.style.opacity = '0';
      return n;
    });
    this.el.classList.add(ROLLING);
    over.append(...nodes);
    box.append(real, over);
    this.el.append(box);
    return { text: real, box, nodes, at };
  }

  private play(cells: RollCell[], stage: Stage, old: Spots, now: Spots): void {
    const o: KeyframeAnimationOptions = {
      duration: TV_LIVE_MS,
      easing: TV_LIVE_CSS,
      fill: 'both',
    };
    const shift = old.left - now.left,
      beside = this.after ? this.el.nextElementSibling : null;
    if (beside && Math.abs(old.next - now.next) > 0.2)
      this.anims.push(
        beside.animate(
          [{ transform: `translateX(${old.next - now.next}px)` }, { transform: 'none' }],
          { duration: TV_LIVE_MS, easing: TV_LIVE_CSS },
        ),
      );
    cells.forEach((c, i) => {
      const x = c.was ? old.mid.get(c.key) : undefined,
        a = x === undefined ? undefined : x + shift,
        b = c.now ? now.mid.get(c.key) : undefined,
        from = a ?? b ?? 0,
        to = b ?? a ?? 0;
      this.anims.push(
        stage.nodes[i]!.animate(
          [
            {
              transform: stage.at(c, from, a === undefined ? -0.6 : c.from),
              opacity: a === undefined ? 0 : 1,
            },
            {
              transform: stage.at(c, to, b === undefined ? 0.6 : c.to),
              opacity: b === undefined ? 0 : 1,
            },
          ],
          o,
        ),
      );
    });
    const last = this.anims.at(-1);
    if (last) last.onfinish = () => this.finish();
    else this.finish();
  }
}

interface Stage {
  text: Element;
  box: HTMLElement | null;
  nodes: (HTMLElement | SVGElement)[];
  at: (c: RollCell, x: number, row: number) => string;
}

const part = (cls: string): HTMLElement => {
  const n = document.createElement('i');
  n.className = cls;
  return n;
};
const getSize = (el: Element): string => el.getAttribute('font-size') ?? '';

function htmlSpots(el: Element, pieces: Piece[]): Pick<Spots, 'mid' | 'width'> | null {
  const node = el.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const lead = node.textContent!.length - node.textContent!.trimStart().length,
    range = document.createRange();
  range.selectNodeContents(node);
  const all = range.getBoundingClientRect(),
    k = scaleOf(rowOf(el)),
    mid = new Map<string, number>();
  if (!all.width) return null;
  for (const p of pieces) {
    range.setStart(node, lead + p.at);
    range.setEnd(node, lead + p.at + p.text.length);
    const r = range.getBoundingClientRect();
    mid.set(p.key, (r.left + r.width / 2 - all.left) / k);
  }
  return { mid, width: all.width / k };
}

function rowOf(el: Element): HTMLElement | null {
  for (let e = el.parentElement; e; e = e.parentElement) if (e.offsetWidth > 300) return e;
  return null;
}
const scaleOf = (row: HTMLElement | null): number =>
  row ? row.getBoundingClientRect().width / row.offsetWidth || 1 : 1;

interface Job {
  read(): void;
  write(): void;
}
const jobs = new Map<Element, Job>();
let laid: ResizeObserver | null = null;
function laidOut(el: Element, job: Job): void {
  laid ??= new ResizeObserver((entries) => {
    const due = entries.flatMap((e) => jobs.get(e.target) ?? []);
    entries.forEach((e) => forget(e.target));
    due.forEach((j) => j.read());
    due.forEach((j) => j.write());
  });
  jobs.set(el, job);
  laid.observe(el);
}
function forget(el: Element): void {
  jobs.delete(el);
  laid?.unobserve(el);
}

function svgSpots(el: SVGElement, pieces: Piece[]): Spots | null {
  const t = el as SVGTextElement,
    raw = t.textContent,
    lead = raw.length - raw.trimStart().length,
    mid = new Map<string, number>(),
    n = t.getNumberOfChars?.() ?? 0,
    skip = n < raw.length ? lead : 0;
  if (!n) return null;
  let l = Infinity,
    r = -Infinity;
  for (const p of pieces) {
    let a = Infinity,
      b = -Infinity;
    for (let i = p.at + lead - skip; i < p.at + lead - skip + p.text.length && i < n; i++) {
      const e = t.getExtentOfChar(i);
      if (!e.width) continue;
      a = Math.min(a, e.x);
      b = Math.max(b, e.x + e.width);
    }
    if (a > b) continue;
    mid.set(p.key, (a + b) / 2);
    l = Math.min(l, a);
    r = Math.max(r, b);
  }
  return mid.size ? { mid, width: r - l, left: 0, next: 0 } : null;
}
