type Alarms = typeof import('./photo-alarms');
let alarms: Promise<Alarms> | null = null;

export function alarm(fn: (a: Alarms) => void): void {
  alarms ??= import('./photo-alarms');
  alarms.then(fn, () => undefined);
}
