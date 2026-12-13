import { Loaded, PhotoMissing } from '../../../core/photo/photo-loader';
import type { Photos } from '../../../core/photo/photos.service';
import { MIN_RETRY } from '../../../domain/photo/photo-health';
import { photoGuid, PhotoPaths, PhotoRole, sizesFor } from '../../../domain/photo/photo-ladder';
import { html, Markup } from '../markup';
import { inMemory, SHIMMER } from './photo-face';

export type PhotoMemory = Pick<Photos, 'sources' | 'ready' | 'sharp'>;
export type PhotoWork = PhotoMemory & Pick<Photos, 'load' | 'bad'>;

const pathsOf = (el: Element): PhotoPaths => {
  const p: { imu?: string; ims?: string; imm?: string; iml?: string } = {};
  for (const [k, a] of [
    ['ims', 'data-ph-s'],
    ['imm', 'data-ph-m'],
    ['iml', 'data-ph-l'],
    ['imu', 'data-ph-u'],
  ] as const) {
    const v = el.getAttribute(a);
    if (v) p[k] = v;
  }
  return p;
};
const roleOf = (el: Element): PhotoRole =>
  el.getAttribute('data-ph') === 'card' ? 'card' : 'list';

export function photoSlot(
  c: { ini: string; pics: PhotoPaths | null | undefined },
  role: PhotoRole,
  photos: PhotoMemory | null,
): Markup {
  const p = c.pics;
  if (!p || !photoGuid(p)) return html`<i class="cx-av">${c.ini}</i>`;
  const hit = photos ? inMemory(photos, photos.sources(p, sizesFor(role, photos.sharp()))) : null;
  const img =
    hit &&
    html`<img class="mj-pic on now" src="${hit.url}" data-k="${hit.key}" alt="" decoding="async">`;
  return html`<i class="cx-av ph mj-av${hit ? '' : ' wait'}" data-ph="${role}" data-ph-s="${p.ims}" data-ph-m="${p.imm}" data-ph-l="${p.iml}" data-ph-u="${p.imu}"><b>${c.ini}</b>${img}</i>`;
}

interface Job {
  late: ReturnType<typeof setTimeout> | null;
  retry: ReturnType<typeof setTimeout> | null;
  errs: number;
}
const jobs = new WeakMap<Element, Job>();
const watched = new WeakSet<Element>();

export function fillPhotos(root: Element, photos: PhotoWork): void {
  for (const el of Array.from(root.querySelectorAll('[data-ph]'))) {
    const img = el.querySelector(':scope > img');
    if (img) watch(el, img as HTMLImageElement, img.getAttribute('data-k') ?? '', photos);
    else if (!jobs.has(el)) start(el, photos);
  }
}

function start(el: Element, photos: PhotoWork): void {
  const job: Job = { late: null, retry: null, errs: 0 };
  jobs.set(el, job);
  waitAgain(el, job);
  attempt(el, job, photos);
}

function waitAgain(el: Element, job: Job): void {
  if (el.classList.contains('late') || job.late !== null) return;
  el.classList.add('wait');
  job.late = setTimeout(() => {
    job.late = null;
    if (!el.isConnected) return drop(el);
    if (el.classList.contains('wait')) el.classList.replace('wait', 'late');
  }, SHIMMER);
}

function attempt(el: Element, job: Job, photos: PhotoWork): void {
  if (!el.isConnected) return drop(el);
  const sources = photos.sources(pathsOf(el), sizesFor(roleOf(el), photos.sharp()));
  if (!sources.length) return drop(el);
  photos.load(sources).then(
    (l) => {
      if (jobs.get(el) !== job) return;
      if (!el.isConnected) return drop(el);
      put(el, l, photos);
    },
    (e: unknown) => {
      if (jobs.get(el) !== job) return;
      later(el, job, photos, e instanceof PhotoMissing ? e.retryIn : MIN_RETRY);
    },
  );
}

function later(el: Element, job: Job, photos: PhotoWork, ms: number): void {
  if (job.retry !== null) clearTimeout(job.retry);
  job.retry = setTimeout(() => {
    job.retry = null;
    attempt(el, job, photos);
  }, ms);
}

function put(el: Element, l: Loaded, photos: PhotoWork): void {
  const img = el.ownerDocument.createElement('img');
  img.className = 'mj-pic';
  img.alt = '';
  img.decoding = 'async';
  img.setAttribute('data-k', l.key);
  watch(el, img, l.key, photos);
  img.src = l.url;
  el.appendChild(img);
}

function watch(el: Element, img: HTMLImageElement, key: string, photos: PhotoWork): void {
  if (watched.has(img)) return;
  watched.add(img);
  img.addEventListener('load', () => {
    const show = (): void => {
      img.classList.add('on');
      el.classList.remove('wait', 'late');
      const job = jobs.get(el);
      if (job) job.errs = 0;
      stopTimers(el);
    };
    if (typeof img.decode === 'function') img.decode().then(show, show);
    else show();
  });
  img.addEventListener('error', () => {
    if (key) photos.bad(key);
    img.remove();
    if (!el.isConnected) return drop(el);
    const job = jobs.get(el);
    if (!job) {
      start(el, photos);
      return;
    }
    waitAgain(el, job);
    if (++job.errs > 1) later(el, job, photos, MIN_RETRY);
    else attempt(el, job, photos);
  });
}

function stopTimers(el: Element): void {
  const job = jobs.get(el);
  if (!job) return;
  if (job.late !== null) clearTimeout(job.late);
  if (job.retry !== null) clearTimeout(job.retry);
  job.late = job.retry = null;
}

function drop(el: Element): void {
  stopTimers(el);
  jobs.delete(el);
}
