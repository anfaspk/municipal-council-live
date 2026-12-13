
export interface PhotoBases {
  cib: string;
  ccb: string;
}
export const NO_BASES: PhotoBases = Object.freeze({ cib: '', ccb: '' });

const BASE = /^https?:\/\/[^/?#\s]+(\/[^?#\s]*)?$/i;

export function cleanBase(value: unknown): string {
  const v = typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
  return v && BASE.test(v) ? v : '';
}

export function nextBases(cib: unknown, ccb: unknown, last: PhotoBases): PhotoBases {
  const a = cleanBase(cib) || last.cib,
    c = cleanBase(ccb) || last.ccb;
  return a === last.cib && c === last.ccb ? last : Object.freeze({ cib: a, ccb: c });
}
