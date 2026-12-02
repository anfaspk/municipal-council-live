import { signal } from '@angular/core';

export class CountAge {
  private readonly good = new Map<string, number>();
  private readonly failed = new Set<string>();
  readonly since = signal<number | null>(null);

  answered(key: string, now: number): void {
    this.good.set(key, now);
    this.failed.delete(key);
  }
  missed(key: string): void {
    this.failed.add(key);
  }
  look(key: string, list: string | null, ms: number, now: number): void {
    const own = this.good.get(key),
      at = Math.max(own ?? -Infinity, (list !== null && this.good.get(list)) || -Infinity);
    this.since.set(own !== undefined && this.failed.has(key) && now - at > ms ? at : null);
  }
}
