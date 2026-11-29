import { CountSpeed } from '../../domain/count/speed';

export type { CountSpeed };
export const REFRESH_DEFAULT = 10,
  REFRESH_MIN = 5,
  REFRESH_MAX = 300;

export function refreshMs(value: unknown): number {
  const s =
    typeof value === 'number' && Number.isInteger(value)
      ? Math.min(REFRESH_MAX, Math.max(REFRESH_MIN, value))
      : REFRESH_DEFAULT;
  return s * 1000;
}

export const SLOW_FLOOR = 30 * 1000,
  FINAL_FLOOR = 300 * 1000,
  CLOSED_FLOOR = 60 * 1000;

export function countPace(cRS: number, speed: CountSpeed): number {
  return speed === 'fast'
    ? cRS
    : speed === 'slow'
      ? Math.max(cRS, SLOW_FLOOR)
      : Math.max(cRS, FINAL_FLOOR);
}

export const SAMPLES = 10;
export function sampleOf(server: number, ageS: number, got: number): number {
  return server + 500 + (ageS > 0 ? ageS * 1000 : 0) - got;
}
export class OffsetWindow {
  private readonly samples: number[] = [];
  add(sample: number): number {
    this.samples.push(sample);
    if (this.samples.length > SAMPLES) this.samples.shift();
    return this.value()!;
  }
  value(): number | null {
    return this.samples.length ? Math.max(...this.samples) : null;
  }
}
