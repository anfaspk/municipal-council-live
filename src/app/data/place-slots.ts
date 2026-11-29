import { log } from '../core/log/log';

export type Slot = 'w' | 'v';

export class PlaceSlots {
  private readonly inflight = new Map<
    Slot,
    { id: number; ctl: AbortController; done: Promise<boolean> }
  >();
  private readonly applied = new Map<string, number>();
  private seq = 0;

  load(
    slot: Slot,
    id: number,
    what: string,
    get: (signal: AbortSignal) => Promise<() => void>,
  ): Promise<boolean> {
    const cur = this.inflight.get(slot);
    if (cur?.id === id) return cur.done;
    cur?.ctl.abort();
    const ctl = new AbortController(),
      n = ++this.seq,
      key = slot + id;
    const done = (async () => {
      try {
        const apply = await get(ctl.signal);
        if (ctl.signal.aborted) return false;
        if (n > (this.applied.get(key) ?? 0)) {
          this.applied.set(key, n);
          apply();
        }
        return true;
      } catch (e) {
        if (!ctl.signal.aborted) log.warn(what + ' failed', e);
        return false;
      } finally {
        if (this.inflight.get(slot)?.ctl === ctl) this.inflight.delete(slot);
      }
    })();
    this.inflight.set(slot, { id, ctl, done });
    return done;
  }

  cancel(slot: Slot): void {
    this.inflight.get(slot)?.ctl.abort();
    this.inflight.delete(slot);
  }
}
