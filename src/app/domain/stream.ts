import { digits, pad2 } from './format';
import type { Lang } from './locale';


export interface BroadcastWire {
  lC?: string | null;
  sU?: string | null;
}

export interface Broadcast {
  readonly code: string;
  readonly tag: string;
  readonly name: string;
  readonly url: string;
  readonly still: string;
}

const ALIAS: Readonly<Record<string, string>> = { cn: 'zh', sp: 'es', jp: 'ja', kr: 'ko' };

const CLOUDFLARE = /^(https:\/\/[^/?#]+\/[^/?#]+)\/manifest(?:\/video\.(?:m3u8|mpd))?\/?$/i;
const HTTP = /^https?:\/\/[^/?#\s]+\/\S*$/i;

function tagOf(code: string): string {
  const t = ALIAS[code] ?? code;
  try {
    return Intl.getCanonicalLocales(t)[0] ?? '';
  } catch {
    return '';
  }
}

const names = new Map<string, string>();
function nameOf(tag: string, code: string): string {
  const key = tag || code;
  let n = names.get(key);
  if (n === undefined) {
    let own: string | undefined;
    try {
      own = tag ? new Intl.DisplayNames([tag], { type: 'language' }).of(tag) : undefined;
    } catch {
      own = undefined;
    }
    n =
      own && own !== tag ? own.charAt(0).toLocaleUpperCase(tag) + own.slice(1) : code.toUpperCase();
    names.set(key, n);
  }
  return n;
}

export function nameIn(b: Broadcast, page: string): string {
  if (!b.tag) return '';
  let n: string | undefined;
  try {
    n = new Intl.DisplayNames([page], { type: 'language' }).of(b.tag);
  } catch {
    n = undefined;
  }
  return n && n !== b.tag && n.toLocaleLowerCase(page) !== b.name.toLocaleLowerCase(b.tag) ? n : '';
}

function toBroadcast(code: string, sU: string): Broadcast {
  const cf = CLOUDFLARE.exec(sU),
    tag = tagOf(code);
  return Object.freeze({
    code,
    tag,
    name: nameOf(tag, code),
    url: cf ? cf[1] + '/manifest/video.m3u8' : sU,
    still: cf ? cf[1] + '/thumbnails/thumbnail.jpg?time=5s' : '',
  });
}

export function broadcastOf(w: BroadcastWire | null | undefined): Broadcast | null {
  const code = typeof w?.lC === 'string' ? w.lC.trim().toLowerCase() : '',
    sU = typeof w?.sU === 'string' ? w.sU.trim() : '';
  return /^[a-z]{2,8}(-[a-z0-9]{1,8})*$/.test(code) && HTTP.test(sU) ? toBroadcast(code, sU) : null;
}

const PREVIEW_HOST = 'https://customer-5zlgrooam8pvgmfj.cloudflarestream.com';
const PREVIEW_IDS: Readonly<Record<Lang, string>> = {
  ar: '6035f844e475314d2a9e9e96ab4941bc',
  en: '4fb259d2b264a6f542072633d4b89cda',
};
const previews = new Map<Lang, Broadcast>();

export function previewOf(l: Lang): Broadcast {
  let b = previews.get(l);
  if (!b) previews.set(l, (b = toBroadcast(l, `${PREVIEW_HOST}/${PREVIEW_IDS[l]}/manifest`)));
  return b;
}

export interface StreamResume {
  readonly url: string;
  readonly at: number;
}

export const resumeAt = (b: Broadcast | null, from: StreamResume | null): number =>
  b && from && b.url === from.url ? from.at : 0;

export function parseBroadcasts(raw: readonly unknown[]): readonly Broadcast[] {
  const seen = new Set<string>(),
    out: Broadcast[] = [];
  for (const w of raw) {
    const b = broadcastOf(w && typeof w === 'object' ? (w as BroadcastWire) : null);
    if (b && !seen.has(b.code)) {
      seen.add(b.code);
      out.push(b);
    }
  }
  return Object.freeze(out);
}

export function pickBroadcast(
  list: readonly Broadcast[],
  page: string,
  chosen?: string | null,
): Broadcast | null {
  const by = (c: string | null | undefined) =>
    c ? list.find((b) => b.code === c || b.tag === c) : undefined;
  return by(chosen) ?? by(page) ?? by('ar') ?? list[0] ?? null;
}

export const sameBroadcast = (a: Broadcast | null, b: Broadcast | null): boolean =>
  a?.code === b?.code && a?.url === b?.url;

export const posterOf = (b: Broadcast | null, height: number): string =>
  b?.still ? `${b.still}&height=${Math.round(height)}` : '';

export type StreamStatus = 'load' | 'ready' | 'error';

export function playTime(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    r = s % 60;
  return h ? `${digits(h)}:${pad2(m)}:${pad2(r)}` : `${digits(m)}:${pad2(r)}`;
}

export const playShare = (time: number, duration: number): number =>
  Number.isFinite(duration) && duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;

export interface Quality {
  readonly level: number;
  readonly height: number;
}

export function qualities(levels: readonly { readonly height: number }[]): Quality[] {
  const seen = new Map<number, number>();
  levels.forEach((l, i) => {
    if (l.height > 0 && !seen.has(l.height)) seen.set(l.height, i);
  });
  return [...seen]
    .map(([height, level]) => ({ level, height }))
    .sort((a, b) => b.height - a.height);
}
