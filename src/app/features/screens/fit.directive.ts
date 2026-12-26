import { DestroyRef, Directive, DOCUMENT, effect, ElementRef, inject } from '@angular/core';
import { ViewportState } from '../../core/screen/viewport.state';
import { isRtl } from '../../domain/locale';
import { BURN_STEP, type Drift, driftAt, NO_DRIFT } from '../../shared/motion/burn-in.model';
import { setLiteFx } from '../../shared/motion/effects-tier';
import { reducedMotion } from '../../shared/motion/reduced-motion';

const INPUTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'];
@Directive({ selector: '[mjFit]' })
export class FitDirective {
  private readonly root: HTMLElement = inject(ElementRef).nativeElement;
  private readonly html = inject(DOCUMENT).documentElement;
  private readonly viewport = inject(ViewportState);
  private touched = performance.now();
  private drift: Drift = NO_DRIFT;

  constructor() {
    this.html.classList.add('mj-fit');
    const win = inject(DOCUMENT).defaultView,
      input = () => {
        this.touched = performance.now();
        this.place(NO_DRIFT, false);
      };
    for (const ev of INPUTS) win?.addEventListener(ev, input, { capture: true, passive: true });
    const tick = setInterval(() => {
      const l = this.viewport.layout();
      this.place(
        l.form === 'stage' ? driftAt(performance.now() - this.touched, reducedMotion()) : NO_DRIFT,
        true,
      );
    }, BURN_STEP);
    effect(() => {
      const l = this.viewport.layout(),
        safe = this.viewport.safe(),
        st = this.root.style,
        flow = l.form === 'flow';
      for (const el of [this.root, this.html]) {
        if (el.dataset['form'] !== l.form) el.dataset['form'] = l.form;
        if (el.dataset['tier'] !== l.tier) el.dataset['tier'] = l.tier;
        el.toggleAttribute('data-short', l.short);
        el.toggleAttribute('data-tight', l.tight);
        el.toggleAttribute('data-tall', l.tall);
        el.toggleAttribute('data-ultra', l.ultra);
      }
      this.html.classList.toggle('mj-zoomed', l.scroll);
      const fx = this.viewport.fx();
      if (this.html.dataset['fx'] !== fx) this.html.dataset['fx'] = fx;
      setLiteFx(fx === 'lite');
      st.setProperty('--fit-scale', String(l.scale));
      if (flow) {
        st.removeProperty('--fit-h');
        for (const p of [
          'position',
          'left',
          'right',
          'top',
          'margin',
          'width',
          'height',
          'transform-origin',
          'transform',
          'translate',
          'transition',
        ])
          st.removeProperty(p);
        return;
      }
      const x = safe.left + Math.max(0, (safe.width - l.frameW * l.scale) / 2),
        rtl = isRtl();
      st.position = l.scroll ? 'absolute' : 'fixed';
      st.left = l.scroll ? (rtl ? 'auto' : '0') : x > 0.05 ? x.toFixed(1) + 'px' : '0';
      st.right = l.scroll && rtl ? '0' : 'auto';
      st.top = l.scroll || safe.top < 0.05 ? '0' : safe.top.toFixed(1) + 'px';
      st.margin = '0';
      st.width = l.frameW.toFixed(1) + 'px';
      st.height = (l.frameH ?? 0).toFixed(1) + 'px';
      st.setProperty('--fit-h', st.height);
      st.transformOrigin = l.scroll && rtl ? '100% 0' : '0 0';
      st.transform = 'scale(' + l.scale.toFixed(5) + ')';
    });
    effect(() => {
      const skin = this.viewport.skin();
      if (skin) this.html.dataset['skin'] = skin;
      else delete this.html.dataset['skin'];
    });
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      for (const ev of INPUTS) win?.removeEventListener(ev, input, { capture: true });
      this.html.classList.remove('mj-fit', 'mj-zoomed');
      for (const a of ['form', 'tier', 'short', 'tight', 'tall', 'ultra', 'fx', 'skin'])
        this.html.removeAttribute('data-' + a);
      setLiteFx(false);
    });
  }

  private place(d: Drift, glide: boolean): void {
    if (d.x === this.drift.x && d.y === this.drift.y) return;
    this.drift = d;
    const st = this.root.style,
      k = this.viewport.layout().scale;
    st.transition = glide ? 'translate ' + BURN_STEP + 'ms linear' : '';
    st.translate = !d.x && !d.y ? '' : (d.x * k).toFixed(2) + 'px ' + (d.y * k).toFixed(2) + 'px';
  }
}
