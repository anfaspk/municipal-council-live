import { CountEvent } from '../domain/count/diff';
import { isDue } from '../domain/count/speed';

export interface Read {
  key: string;
  get: (signal: AbortSignal) => Promise<unknown>;
  apply: (answer: unknown, evs: CountEvent[], turn: number) => void;
  fail: string;
}

export class CountReads {
  private readonly asked = new Map<string, number>();
  private readonly flying = new Set<string>();
  private turns = 0;
  turn(): number {
    return ++this.turns;
  }
  busy(key: string): boolean {
    return this.flying.has(key);
  }

  due(key: string, every: number, now: number): boolean {
    return !this.flying.has(key) && isDue(this.asked.get(key), every, now);
  }
  at(key: string): number {
    return this.asked.get(key) ?? -Infinity;
  }
  again(key: string): void {
    this.asked.delete(key);
  }
  async ask<T>(key: string, now: number, read: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const before = this.asked.get(key);
    this.asked.set(key, now);
    this.flying.add(key);
    try {
      return await read();
    } catch (e) {
      if (signal?.aborted && this.asked.get(key) === now) {
        if (before === undefined) this.asked.delete(key);
        else this.asked.set(key, before);
      }
      throw e;
    } finally {
      this.flying.delete(key);
    }
  }
}
