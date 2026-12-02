import { signal } from '@angular/core';
import { ct } from '../../core/i18n/count-strings';
import { CountStore } from '../../data/count.store';
import { CEvent, CGov, countGov, CWil, govTied, leftOf } from '../../domain/count/count';
import { fmt, pct, pctOf } from '../../domain/format';
import { FrameLoop } from '../../shared/motion/frame-loop.service';
import { restartAnimation } from '../../shared/motion/restart-animation';
import { countUp } from '../../shared/motion/tween';
import { CountWallState } from './count-wall-state';
import { CountStage } from './stage/count-stage.component';
import { f1 } from './stage/stage-camera';
import { Face, Origin, WallFaces } from './wall-faces';

export const RACE_SCROLL = '.cx-race .rs-grid';
export const cssEscape = (s: string): string => (window.CSS && CSS.escape ? CSS.escape(s) : s);

export interface LiveHost {
  feed: CountStore;
  frames: FrameLoop;
  faces: WallFaces;
  state: CountWallState;
  stage(): CountStage;
  still(): boolean;
  instant(): boolean;
  govPanel(face: Face, gv: CGov, w?: CWil): void;
  detectChanges(): void;
  manualHold(): void;
  goGovUser(id: string): void;
  selectWil(w: CWil, user: boolean, origin?: Origin): void;
  backToList(user: boolean): void;
}

export class WallLive {
  constructor(private readonly h: LiveHost) {}

  countUps(face: Element): void {
    if (this.h.instant()) return;
    const up = (attr: string, dur: number, format: (v: number) => string) =>
      face.querySelectorAll(`[${attr}]`).forEach((e) =>
        countUp(this.h.frames, e, 1, {
          dur,
          format: (k) => format(k * Number(e.getAttribute(attr))),
          scope: 'wall',
        }),
      );
    up('data-cu', 1500, fmt);
    up('data-pct', 1700, pct);
  }
  wireNat(face: Face): void {
    face.querySelectorAll('.cx-gr').forEach((b) => {
      const id = b.getAttribute('data-g')!;
      b.addEventListener('click', () => this.h.goGovUser(id));
      b.addEventListener('pointerenter', () => this.h.stage().natHover(id, true));
      b.addEventListener('pointerleave', () => this.h.stage().natHover(id, false));
    });
    this.countUps(face);
  }
  wireGov(face: Face, gv: CGov): void {
    face.querySelectorAll('.cx-w,.cxr-c').forEach((b) => {
      b.addEventListener('click', () => {
        const w = this.h.feed.wil(gv.id, b.getAttribute('data-w')!);
        if (w) this.h.selectWil(w, true, WallFaces.origin(face, b));
      });
      b.addEventListener('pointerenter', () => {
        this.h.stage().hoverWilayat(b.getAttribute('data-w'), true);
      });
      b.addEventListener('pointerleave', () => {
        this.h.stage().hoverWilayat(b.getAttribute('data-w'), false);
      });
    });
    this.countUps(face);
  }
  wireWil(face: Face): void {
    const bk = face.querySelector('.cx-bk');
    if (bk) bk.addEventListener('click', () => this.h.backToList(true));
    face.querySelectorAll('.cxr-tab').forEach((b) =>
      b.addEventListener('click', () => {
        this.h.manualHold();
        this.resTab(face, b.getAttribute('data-t')!);
      }),
    );
    if (this.h.state.res) this.countUps(face);
    const cl = face.querySelector(RACE_SCROLL);
    if (cl)
      ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach((ev) =>
        cl.addEventListener(ev, () => this.h.manualHold(), { passive: true }),
      );
  }
  resTab(face: Face, t: string): void {
    const tl = face.querySelector('.cxr-tabs');
    if (!tl) return;
    tl.setAttribute('data-t', t);
    tl.querySelectorAll<HTMLElement>('.cxr-tab').forEach((b) => {
      const on = b.getAttribute('data-t') === t;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    face.querySelectorAll<HTMLElement>('.cxr-pane').forEach((p) => {
      const on = p.getAttribute('data-t') === t;
      p.hidden = !on;
      if (on) {
        restartAnimation(p, 'in', !this.h.still());
        if (t === 'win') this.countUps(p);
      }
    });
  }
  natNums(gid?: string): void {
    const f = this.h.faces.current(),
      { feed, state } = this.h;
    if (!f || state.mode !== 'nat' || !f.querySelector('.cx-natp')) return;
    const n = feed.national(),
      num = (known: boolean, v: string) => (known ? v : '—');
    const set = (s: string, v: string) => {
      const e = f.querySelector(s);
      if (e) e.textContent = num(n.known, v);
    };
    set('.cx-xc', fmt(n.counted));
    set('.cx-xl', fmt(leftOf(n)));
    set('.cx-xp', pctOf(n.counted, n.cast));
    f.querySelector('.cx-xpp')?.setAttribute('data-pct', String(n.p));
    set('.cx-xpp', pct(n.p));
    set('.cx-gs .cx-st.m b', fmt(n.m));
    set('.cx-gs .cx-st.m em', pctOf(n.m, n.cast));
    set('.cx-gs .cx-st.f b', fmt(n.f));
    set('.cx-gs .cx-st.f em', pctOf(n.f, n.cast));
    const of = f.querySelector('.cx-gs .cx-st.l em');
    if (of) of.textContent = ct('cOfCast', { v: num(n.known, fmt(n.cast)) });
    feed.govs.forEach((gv) => {
      const row = f.querySelector<HTMLElement>('.cx-gr[data-g="' + gv.id + '"]');
      if (!row) return;
      const s = countGov(gv, true),
        cell = (q: string, v: string) => (row.querySelector(q)!.textContent = num(s.known, v)),
        upd = gv.id === gid;
      row.className =
        'cx-w cx-gr ' +
        (s.decl === s.n ? 'decl' : s.counted ? 'count' : 'await') +
        (state.natHot === gv.id ? ' hot' : '') +
        (govTied(gv) ? ' tie' : '') +
        (upd || row.classList.contains('upd') ? ' upd' : '');
      cell('.pc', pct(s.p));
      row.querySelector<HTMLElement>('.pg i')!.style.width = f1(s.p) + '%';
      cell('.n.c', fmt(s.counted));
      cell('.n.l', fmt(leftOf(s)));
      cell('.n.m', fmt(s.m));
      cell('.n.f', fmt(s.f));
      if (upd) setTimeout(() => row.classList.remove('upd'), 1200);
    });
  }
  govLive(gv: CGov, w?: CWil): void {
    const f = this.h.faces.current();
    if (!f || !f.querySelector('.cx-gov')) return;
    this.h.govPanel(f, gv, w);
    this.h.detectChanges();
    (w ? [w] : gv.wil).forEach((x) => {
      const row = f.querySelector<HTMLElement>('.cx-w[data-w="' + cssEscape(x.n) + '"]');
      if (!row) return;
      const has = (c: string) => (row.classList.contains(c) ? ' ' + c : '');
      row.className =
        'cx-w ' + x.st + (w ? ' upd' : has('upd')) + (x.conflict ? ' tie' : '') + has('was');
      if (w) setTimeout(() => row.classList.remove('upd'), 1200);
    });
  }
}

export class WallBanners {
  readonly list = signal<{ id: number; event: CEvent; out: boolean }[]>([]);
  private n = 0;
  private last = -Infinity;
  constructor(private readonly h: { detectChanges(): void; destroyed(): boolean }) {}

  show(e: CEvent): boolean {
    const now = performance.now();
    if (now - this.last < 7000) return false;
    this.last = now;
    const id = ++this.n;
    this.list.update((bs) => [...bs, { id, event: e, out: false }]);
    this.h.detectChanges();
    setTimeout(() => {
      if (this.h.destroyed()) return;
      this.list.update((bs) => bs.map((b) => (b.id === id ? { ...b, out: true } : b)));
      setTimeout(() => {
        if (!this.h.destroyed()) this.list.update((bs) => bs.filter((b) => b.id !== id));
      }, 900);
    }, 5200);
    return true;
  }
}
