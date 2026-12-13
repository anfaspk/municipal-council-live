export class Leaving<K> {
  private readonly keys = new Set<K>();

  go(key: K, fn: () => void): void {
    this.keys.add(key);
    queueMicrotask(() => {
      if (this.keys.delete(key)) fn();
    });
  }
  stay(key: K): void {
    this.keys.delete(key);
  }
  has(key: K): boolean {
    return this.keys.has(key);
  }
}
