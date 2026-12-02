/**
 * Candidate photo urls.
 *
 * The API sends each photo as a path (fields imu / ims / imm / iml of a candidate), in one of two formats, and both
 * base urls once, in election/detail:
 *   - asset path "<size>/<candidate guid>.png"                       -> url = cIB + "/" + path
 *     (photo application of the result servers, e.g. https://result.elections.om/CandidateImages/2026v1)
 *   - CDN path   "<candidate guid>/<1|10|11>/photo-<lg|md|sm>.png"   -> url = cCB + "/" + path
 *     (MOI CDN, e.g. https://cdn.moi.gov.om/ele/1005/cnd/dp)
 *
 * The base is chosen from the path itself, never from a mode flag: election/detail and the result routes are polled at
 * different times, so after a source switch a path and a mode could come from two different moments.
 *
 * ServerClock sets both bases after every election/detail answer. Until the base of a path is known, and for any value
 * that is not exactly one of these paths, there is no url (the screen shows the initials instead).
 */
const GUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ASSET_PATH = new RegExp(`^(sm|md|lg)/${GUID}\\.png$`, 'i');
const CDN_PATH = new RegExp(`^${GUID}/(1|10|11)/photo-(sm|md|lg)\\.png$`, 'i');
const BASE = /^https?:\/\/[^/?#\s]+(\/[^?#\s]*)?$/i;

let assetBase = '';
let cdnBase = '';

const cleanBase = (value: unknown): string => {
  const v = typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
  return v && BASE.test(v) ? v : '';
};

/**
 * keeps each value that is an absolute http(s) url without a query or fragment;
 * a missing or invalid value leaves the last good base of that kind as it is
 */
export function setPhotoBases(cib: unknown, ccb: unknown): void {
  const a = cleanBase(cib);
  const c = cleanBase(ccb);
  if (a) assetBase = a;
  if (c) cdnBase = c;
}

/** full photo url of a path from the API, or undefined (no base for its format yet, missing or unexpected value) */
export function photoUrl(path: unknown): string | undefined {
  const p = typeof path === 'string' ? path.trim() : '';
  if (assetBase && ASSET_PATH.test(p)) return assetBase + '/' + p;
  if (cdnBase && CDN_PATH.test(p)) return cdnBase + '/' + p;
  return undefined;
}
