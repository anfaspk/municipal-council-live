import { inject, signal } from '@angular/core';
import { Photos } from '../../core/photo/photos.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ScreenState } from '../../core/screen/screen.state';
import { ct } from '../../core/i18n/count-strings';
import { CEvent, CGov, countRace, CWil } from '../../domain/count/count';
import { AHEAD } from '../../domain/count/speed';
import { ListPager } from '../../shared/motion/list-pager';
import { govWalk, natWalk } from './count-wall.model';
import { DrawFocus } from '../../core/screen/draw-focus';
import { RailPick, RailView } from './panels/wilayat-rail.component';
import { WilayatPanel } from './panels/wilayat-panel.component';
import { seatHolders, STATUS_LABEL } from './stage/stage-markup';
import { Face, Origin, WallFaces } from './wall-faces';
import { cssEscape, LiveHost, RACE_SCROLL, WallLive } from './wall-live';
import { WallMemo, type WallPlace } from './wall-memo';
import { WallPlayback } from './wall-playback';
import { listSep } from '../../domain/locale';
import { wilEn } from '../../domain/places/places';

export interface ScreensHost extends Omit<LiveHost, 'selectWil' | 'backToList'> {
  play: WallPlayback;
  wilPanel(face: Face): WilayatPanel | undefined;
  detectChanges(): void;
  say(text: string, polite: boolean): void;
  sec(): number;
}

export class WallScreens {
  readonly live: WallLive;
  private readonly drawBack = inject(DrawFocus);
  private readonly memo = inject(WallMemo);
  private readonly screen = inject(ScreenState);
  private readonly photos = inject(Photos);
  private link: string | null = null;
  private linkWil: number | null = null;
  private readonly pager: ListPager;
  readonly rail = signal<RailView | null>(null);
  constructor(private readonly h: ScreensHost) {
    this.pager = new ListPager(h.frames, h.play.clock, 'wall');
    this.live = new WallLive({
      ...h,
      selectWil: (w, user, origin) => this.selectWil(w, user, origin),
      backToList: (user) => this.backToList(user),
    });
    h.feed.events.pipe(takeUntilDestroyed()).subscribe(() => {
      this.listIn();
      this.warmRegion(this.h.state.gov);
    });
  }

  fromSwitch(): WallPlace | null {
    const m = this.memo.take();
    if (m) this.h.state.pendWil = m.wid === null ? null : (this.h.feed.wilById(m.wid)?.n ?? null);
    return m;
  }
  keep(key: string, paused: boolean): void {
    const s = this.h.state,
      n = s.mode === 'gov' ? s.wil : null,
      w =
        n === null
          ? null
          : this.h.feed.gov(s.gov ?? '')?.wil.find((x) => [x.n, x.ar, wilEn(x.id)].includes(n));
    this.memo.keep({ key, wid: w?.id ?? null, paused });
  }

  fromDraw(): string | null {
    const b = this.drawBack.takeBack();
    this.h.state.pendWil = b ? (this.h.feed.wilById(b.id)?.n ?? null) : null;
    return b?.gid ?? null;
  }

  fromLink(): string | null {
    const b = this.screen.takeBootWil();
    this.linkWil = b?.wil ?? null;
    return (this.link = b?.gov ?? null);
  }
  regionOf(gid?: string | null): string {
    const g = this.link;
    if (g && this.h.feed.ready()) this.link = null;
    return gid || g || this.screen.region();
  }

  private leaveLink(id: string | null): void {
    if (this.link && this.link !== id) this.link = this.linkWil = null;
  }

  natHot(id: string | null): void {
    this.h.stage().natHot(id);
    this.h.faces
      .current()
      ?.querySelectorAll('.cx-gr')
      .forEach((b) => b.classList.toggle('hot', b.getAttribute('data-g') === id));
  }
  private candIds(w: CWil): string {
    return w.cands
      .map((c) => c.id)
      .sort()
      .join(' ');
  }
  wilLive(gv: CGov, w: CWil): void {
    const f = this.h.faces.current(),
      pin = f && f.querySelector('.cx-wil');
    if (!f || !pin || pin.getAttribute('data-w') !== w.n) return;
    if (
      pin.getAttribute('data-st') !== (w.st === 'await' ? 'await' : 'on') ||
      pin.getAttribute('data-c') !== this.candIds(w)
    ) {
      const top = f.querySelector(RACE_SCROLL)?.scrollTop ?? 0;
      this.h.faces.render(this.h.faces.currentIndex(), this.h.faces.view('wilayat', gv, w));
      if (!f._rv) f.classList.add('now');
      this.live.wireWil(f);
      const sc2 = f.querySelector(RACE_SCROLL);
      if (sc2) sc2.scrollTop = top;
      this.page();
      return;
    }
    const panel = this.h.wilPanel(f);
    panel?.updateHead(gv, w);
    panel?.updateRace(w);
    this.h.detectChanges();
  }
  pick({ wil, row }: RailPick): void {
    const w = this.h.feed.wilById(wil.id),
      face = this.h.faces.current();
    if (!w || !face) return;
    const [x, y] = WallFaces.origin(face, row);
    this.selectWil(w, true, [Math.max(0, Math.min(face.offsetWidth, x)), y]);
  }
  private closeRail(): void {
    this.rail.update((v) => v && { ...v, on: false });
  }
  private railLive(gov: CGov): void {
    this.rail.update((v) => (v?.on && v.gov.id === gov.id ? { ...v, gov } : v));
  }
  goNat(instant?: boolean): void {
    this.leaveLink(null);
    this.pager.stop();
    this.closeRail();
    Object.assign(this.h.state, { mode: 'nat', gov: null, wil: null, natHot: null });
    this.h.feed.focus(null);
    this.h.feed.want(null);
    const stage = this.h.stage();
    stage.prepareNational(instant);
    this.live.wireNat(this.h.faces.swap(this.h.faces.view('national'), null, instant));
    stage.showNational(instant);
  }
  goGov(id: string, instant?: boolean): void {
    this.leaveLink(id);
    const governorate = this.h.feed.gov(id)!,
      state = this.h.state;
    this.pager.stop();
    this.closeRail();
    Object.assign(state, { mode: 'gov', gov: id, wil: null });
    this.h.feed.focus(id);
    this.h.feed.want(null);
    const stage = this.h.stage();
    stage.prepareGovernorate(id, instant);
    const face = this.h.faces.swap(this.h.faces.view('governorate', governorate), null, instant);
    this.live.wireGov(face, governorate);
    stage.showGovernorate(governorate, instant, () => {
      const link = this.h.feed.ready() ? this.linkWil : null;
      if (state.pendWil || link !== null) {
        const wilayat =
          link !== null ? this.h.feed.wilById(link) : this.h.feed.wil(id, state.pendWil!);
        state.pendWil = null;
        this.linkWil = null;
        if (wilayat) this.selectWil(wilayat, true);
      }
    });
  }
  selectWil(w: CWil, user?: boolean, origin?: Origin): void {
    const state = this.h.state;
    if (state.mode !== 'gov' || w.gid !== state.gov) return;
    const gv = this.h.feed.gov(state.gov)!,
      face = this.h.faces.current()!,
      same = state.wil === w.n;
    if (!this.h.stage().landed) {
      state.pendWil = w.n;
      return;
    }
    if (same) return;
    state.wil = w.n;
    this.h.feed.want(w.id);
    this.h.stage().setSel(w.n);
    const view = this.h.faces.view('wilayat', gv, w);
    this.live.wireWil(this.h.faces.swap(view, origin || WallFaces.origin(face)));
    if (user)
      this.walkFrom(
        gv,
        gv.wil.findIndex((x) => x.id === w.id),
      );
    this.rail.set({ gov: gv, wil: w.n, per: this.h.sec() * 1000, on: true });
    this.page();
    this.h.say(w.n + listSep() + ct(STATUS_LABEL[w.st]), !!user);
  }
  backToList(user?: boolean): void {
    const state = this.h.state;
    if (state.mode !== 'gov' || !state.wil) return;
    const gv = this.h.feed.gov(state.gov!)!;
    this.pager.stop();
    this.closeRail();
    if (user) this.walkFrom(gv, -1);
    const wn = cssEscape(state.wil);
    state.wil = null;
    this.h.feed.want(null);
    this.h.stage().setSel(null);
    const f = this.h.faces.swap(
      this.h.faces.view('governorate', gv),
      WallFaces.origin(this.h.faces.current()!),
    );
    this.live.wireGov(f, gv);
    f.querySelector('.cx-w[data-w="' + wn + '"],.cxr-c[data-w="' + wn + '"]')?.classList.add('was');
  }
  planNat(): void {
    const ids = this.h.feed.govs.map((g) => g.id),
      walk = natWalk(ids.length, this.h.sec()),
      clock = this.h.play.clock;
    const cycle = (k: number) => {
      const s = walk.start(k);
      ids.forEach((id, i) => clock.at(s + i * walk.step, () => this.natHot(id)));
      clock.at(s + walk.off, () => this.natHot(null));
      clock.at(s + walk.length - 40, () => cycle(k + 1));
    };
    cycle(0);
  }
  planGov(gv: CGov, from = -1): void {
    const walk = govWalk(gv.wil.length, this.h.sec()),
      clock = this.h.play.clock;
    const cycle = (k: number, s: number, after = -1) => {
      if (k > 0) clock.at(s, () => this.h.stage().relock());
      clock.at(s, () => this.warm(gv.wil[after + 1]));
      gv.wil.forEach((w, i) => {
        if (i <= after) return;
        const at = s + walk.hold + i * walk.per;
        clock.at(at - AHEAD, () => this.h.feed.ahead(w.id));
        clock.at(at, () => {
          const cur = this.h.feed.wilById(w.id);
          if (cur) this.selectWil(cur, false);
          this.warm(gv.wil[i + 1]);
        });
      });
      clock.at(s + walk.back, () => this.backToList(false));
      const next = clock.at(s + walk.length - 40, () => cycle(k + 1, next.at + 40));
    };
    if (from < 0) cycle(0, walk.start(0));
    else cycle(0, clock.now() - walk.hold - from * walk.per, from);
  }
  private walkFrom(gv: CGov, from: number): void {
    this.h.play.clock.reset();
    this.planGov(gv, from);
    this.h.play.sync();
  }
  private warm(w: CWil | undefined): void {
    const cur = w && this.h.feed.wilById(w.id);
    if (cur)
      this.photos.warmFaces(
        cur.cands.map((c) => ({
          pics: c.pics,
          role: c.rank >= 1 && c.rank <= cur.seats + 1 ? 'card' : 'list',
        })),
      );
  }
  warmRegion(gid: string | null): void {
    const gv = gid ? this.h.feed.gov(gid) : null;
    if (gv)
      this.photos.warmFaces(
        gv.wil.flatMap((w) =>
          seatHolders(w, countRace(w)).held.map((c) => ({ pics: c.pics, role: 'list' as const })),
        ),
      );
  }
  private page(): void {
    this.pager.stop();
    const clock = this.h.play.clock;
    this.pager.run(() => this.h.faces.current()?.querySelector<HTMLElement>(RACE_SCROLL) ?? null, {
      time: this.h.sec() * 1000,
      travel: !this.h.still(),
      wait: (ms) => {
        clock.shift(clock.now(), ms);
        this.rail.update((v) => v && { ...v, per: v.per + ms });
      },
    });
  }
  settle(): void {
    const { mode, gov } = this.h.state;
    if (mode === 'nat') {
      this.live.natNums();
      this.h.stage().settle();
    } else if (mode === 'gov') {
      const gv = this.h.feed.gov(gov!);
      if (!gv) return;
      this.live.govLive(gv);
      this.railLive(gv);
      this.h.stage().settle(gv);
      const w = this.h.state.wil ? this.h.feed.wil(gv.id, this.h.state.wil) : null,
        face = this.h.faces.current();
      if (w && face && (this.h.wilPanel(face)?.shown ?? w) !== w) this.wilLive(gv, w);
    }
  }
  private listIn(): void {
    const { mode, gov, wil } = this.h.state,
      gv = this.screen.is('wall') && mode === 'gov' && wil ? this.h.feed.gov(gov!) : null,
      w = gv && this.h.feed.wil(gv.id, wil!),
      face = this.h.faces.current();
    if (gv && w?.detail && face && this.h.wilPanel(face)?.shown.detail === false)
      this.wilLive(gv, w);
  }
  answer(e: CEvent): void {
    const state = this.h.state;
    if (e.listed) {
      if (state.mode === 'gov' && state.gov === e.gov.id && state.wil === e.w.n)
        this.wilLive(e.gov, e.w);
      return;
    }
    if (state.mode === 'nat') {
      this.live.natNums(e.gov.id);
      this.h.stage().natLive(e.gov.id);
      return;
    }
    if (state.mode !== 'gov' || state.gov !== e.gov.id) return;
    this.h.stage().updNode(e.w);
    this.live.govLive(e.gov, e.w);
    this.railLive(e.gov);
    if (state.wil === e.w.n) this.wilLive(e.gov, e.w);
  }
}
