import { Axis, GLIDE, glideFrames, GlideOpts, scaleAt, settleMs, springAt } from './spring';

function layoutOf(n: HTMLElement): { x: number; y: number } {
  let x = 0,
    y = 0,
    e: HTMLElement | null = n;
  while (e) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

interface Place {
  x: number;
  y: number;
  i: number;
  node: HTMLElement;
}
interface Run {
  node: HTMLElement;
  anim: Animation;
  ax: Axis;
  ay: Axis;
  ms: number;
  o: GlideOpts;
}

export class Glide {
  private places = new Map<string, Place>();
  private readonly runs = new Map<string, Run>();

  constructor(
    private readonly host: HTMLElement,
    private readonly rise: string,
    private readonly enter = false,
  ) {}

  update(nodes: readonly HTMLElement[], still: boolean, liftOf: (n: HTMLElement) => number): void {
    const h = layoutOf(this.host),
      now = new Map<string, Place>(),
      at = new Map<string, { ax: Axis; ay: Axis; k: number }>();
    nodes.forEach((node, i) => {
      const p = layoutOf(node);
      now.set(node.dataset['id']!, { x: p.x - h.x, y: p.y - h.y, i, node });
    });
    this.runs.forEach((r, id) => {
      const ms = Math.min(r.ms, Number(r.anim.currentTime ?? r.ms)),
        t = ms / 1000;
      if (r.anim.playState === 'running')
        at.set(id, {
          ax: springAt(GLIDE, r.ax, t),
          ay: springAt(GLIDE, r.ay, t),
          k: scaleAt(ms / r.ms, r.o),
        });
    });
    const before = this.places;
    this.places = now;
    this.runs.forEach((r, id) => {
      if (still || now.get(id)?.node !== r.node) this.stop(id);
    });
    if (still || !before.size) return;
    now.forEach((q, id) => {
      const p = before.get(id);
      if (!p) {
        if (this.enter)
          q.node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
        return;
      }
      const cur = at.get(id),
        ax: Axis = { x: p.x - q.x + (cur?.ax.x ?? 0), v: cur?.ax.v ?? 0 },
        ay: Axis = { x: p.y - q.y + (cur?.ay.x ?? 0), v: cur?.ay.v ?? 0 },
        reshaped = p.node !== q.node,
        moved = Math.abs(ax.x) > 0.5 || Math.abs(ay.x) > 0.5;
      if (!moved && !reshaped && (!cur || Math.abs(ax.v) + Math.abs(ay.v) < 20)) {
        if (cur) this.stop(id);
        return;
      }
      const lift = liftOf(q.node),
        o: GlideOpts = {
          from: cur?.k ?? 1,
          lift: !moved ? 0 : q.i < p.i ? lift : q.i > p.i ? -lift * 0.4 : 0,
        };
      if (reshaped) o.fade = 0.25;
      this.play(id, q.node, ax, ay, o, q.i < p.i);
    });
  }

  private play(id: string, n: HTMLElement, ax: Axis, ay: Axis, o: GlideOpts, up: boolean): void {
    this.stop(id);
    const ms = settleMs(GLIDE, ax, ay),
      anim = n.animate(glideFrames(GLIDE, ax, ay, ms, o), { duration: ms, easing: 'linear' });
    n.classList.toggle(this.rise, up);
    const run: Run = { node: n, anim, ax, ay, ms, o };
    this.runs.set(id, run);
    anim.onfinish = () => {
      if (this.runs.get(id) === run) this.stop(id);
    };
  }

  private stop(id: string): void {
    const r = this.runs.get(id);
    if (!r) return;
    this.runs.delete(id);
    r.anim.cancel();
    r.node.classList.remove(this.rise);
  }
}
