import { digits, pad2 } from './format';
import { Lang } from './locale';

export const STREAM_HOST = 'https://customer-5zlgrooam8pvgmfj.cloudflarestream.com';
export const STREAM_IDS: Readonly<Record<Lang, string>> = {
  ar: '6035f844e475314d2a9e9e96ab4941bc',
  en: '4fb259d2b264a6f542072633d4b89cda',
};

export const streamUrl = (l: Lang): string => `${STREAM_HOST}/${STREAM_IDS[l]}/manifest/video.m3u8`;

export const streamPoster = (l: Lang, height: number): string =>
  `${STREAM_HOST}/${STREAM_IDS[l]}/thumbnails/thumbnail.jpg?time=5s&height=${Math.round(height)}`;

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
