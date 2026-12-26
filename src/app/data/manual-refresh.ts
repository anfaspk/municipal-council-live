import { signal } from '@angular/core';
import type { Poll } from '../core/poll/poll-scheduler';

export const GAP = 5000;

export class ManualRefresh {
  private readonly _busy = signal(false);
  readonly busy = this._busy.asReadonly();
  private at = -Infinity;
  private asked = false;

  constructor(private readonly poll: () => Pick<Poll, 'running' | 'refresh'> | null) {}

  get asking(): boolean {
    return this.asked;
  }

  ask(): void {
    const now = performance.now(),
      poll = this.poll();
    if (!poll?.running || now - this.at < GAP) return;
    this.at = now;
    this.asked = true;
    poll.refresh();
  }
  run(signal: AbortSignal, read: Promise<void>): Promise<void> {
    if (!this.asked) return read;
    this.asked = false;
    this._busy.set(true);
    const end = () => this._busy.set(false);
    signal.addEventListener('abort', end, { once: true });
    return read.finally(() => {
      if (!signal.aborted) end();
    });
  }
}
