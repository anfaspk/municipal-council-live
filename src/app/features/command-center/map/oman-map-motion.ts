import { easeExpo, easeSpring } from '../../../shared/motion/easing';
import { FrameHandle, FrameLoop } from '../../../shared/motion/frame-loop.service';
import { tween } from '../../../shared/motion/tween';

export class MapExtrusion {
  readonly ext: Record<string, number> = {};
  readonly hov: Record<string, number> = {};
  private readonly hovTw: Record<string, FrameHandle> = {};
  private extTw: FrameHandle | null = null;

  constructor(
    private readonly frames: FrameLoop,
    private readonly draw: () => void,
    private readonly ids: () => readonly string[],
  ) {}

  add(id: string): void {
    this.hov[id] = 0;
    this.ext[id] = 1;
  }
  flatten(gid: string | null, ms = 650, ease = easeExpo): void {
    if (this.extTw) this.extTw.stop();
    const ids = this.ids();
    const from: Record<string, number> = {},
      to: Record<string, number> = {};
    ids.forEach((id) => {
      from[id] = this.ext[id]!;
      to[id] = !gid || id === gid ? 1 : 0;
    });
    this.extTw = tween(
      this.frames,
      ms,
      (t) => {
        ids.forEach((id) => {
          this.ext[id] = from[id]! + (to[id]! - from[id]!) * t;
        });
        this.draw();
      },
      null,
      ease,
    );
  }
  lift(gid: string, v: number): void {
    if (this.hovTw[gid]) this.hovTw[gid].stop();
    const from = this.hov[gid]!;
    this.hovTw[gid] = tween(
      this.frames,
      420,
      (t) => {
        this.hov[gid] = from + (v - from) * t;
        this.draw();
      },
      null,
      easeSpring,
    );
  }
}

const FIGURE_MS = 1200;
export class MapFigures {
  private at: Record<string, number> = {};
  private to: Readonly<Record<string, number>> = {};
  private tw: FrameHandle | null = null;

  constructor(
    private readonly frames: FrameLoop,
    private readonly draw: () => void,
  ) {}

  get(id: string | number): number | undefined {
    return this.at[id];
  }
  set(next: Readonly<Record<string, number>>): void {
    const ids = Object.keys(next);
    if (ids.length === Object.keys(this.to).length && ids.every((id) => next[id] === this.to[id]))
      return;
    const from: Record<string, number> = {};
    ids.forEach((id) => (from[id] = this.at[id] ?? next[id]!));
    this.to = next;
    this.at = { ...from };
    this.tw?.stop();
    if (ids.every((id) => from[id] === next[id])) return;
    this.tw = tween(this.frames, FIGURE_MS, (t) => {
      ids.forEach((id) => (this.at[id] = from[id]! + (next[id]! - from[id]!) * t));
      this.draw();
    });
  }
  stop(): void {
    this.tw?.stop();
  }
}
