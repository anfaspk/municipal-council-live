export const RING_R = 44;
const RING_C = 2 * Math.PI * RING_R;
export function ringDash(k: number): string {
  const c = Math.max(0, Math.min(1, k));
  return (RING_C * c).toFixed(1) + ' ' + RING_C.toFixed(1);
}
