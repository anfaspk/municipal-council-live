import { ct } from '../../../core/i18n/count-strings';
import {
  CCand,
  CGov,
  countGov,
  CRace,
  countRace,
  CSt,
  CWil,
  seedOf,
} from '../../../domain/count/count';
import { name, pct } from '../../../domain/format';
import { GEO } from '../../../domain/geo/geo.data';
import { Pt } from '../../../domain/geo/shapes';
import { html, Markup } from '../../../shared/ui/markup';
import { picClass, portraitOk } from '../../../shared/ui/portrait';
import { f1, f2 } from './stage-camera';
export const STATUS_LABEL: Record<CSt, string> = {
  await: 'stAwait',
  count: 'stCount',
  pend: 'cxCountedSt',
  decl: 'stDecl',
};
export function avatar(c: CCand): Markup {
  const p = c.thumb ?? c.photo;
  return portraitOk(p)
    ? html`<i class="cx-av ph "><b>${c.ini}</b><img class="${picClass(p)}" src="${p}" alt="" decoding="async"></i>`
    : html`<i class="cx-av ">${c.ini}</i>`;
}
export function stageMarkup(u: string, govName: (id: string) => string | null): Markup {
  const paths = Object.entries(GEO.g).map(
    ([id, g]) =>
      html`<path class="cx-g" data-g="${id}" d="${g.d}"><title>${govName(id) ?? ''}</title></path>`,
  );
  return html`<svg class="cx-geo" aria-hidden="true"><defs><pattern id="${u}-dots" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.05"/></pattern><linearGradient id="${u}-sweep" x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(18 .5 .5)"><stop offset="0" class="w0"/><stop offset=".42" class="w1"/><stop offset=".5" class="w2"/><stop offset=".58" class="w1"/><stop offset="1" class="w0"/></linearGradient><radialGradient id="${u}-fill" cx="50%" cy="45%" r="70%"><stop offset="0" class="s0"/><stop offset="1" class="s1"/></radialGradient><linearGradient id="${u}-scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="k0"/><stop offset=".78" class="k1"/><stop offset=".97" class="k2"/><stop offset="1" class="k3"/></linearGradient><clipPath id="${u}-clip"><path class="cx-clipp"/></clipPath></defs><g class="cx-cam">${paths}</g><path class="cx-area" clip-path="url(#${u}-clip)" fill="url(#${u}-fill)" d="M0 0H4000V4000H0Z"/><rect class="cx-dots" clip-path="url(#${u}-clip)" fill="url(#${u}-dots)" width="100%" height="100%"/><g clip-path="url(#${u}-clip)"><rect class="cx-scan" fill="url(#${u}-scan)" x="0" y="0" width="0" height="0"/><rect class="cx-sweep" fill="url(#${u}-sweep)" x="0" y="0" width="0" height="0"/></g><path class="cx-hot" pathLength="1"/><path class="cx-edgeg"/><path class="cx-edge" pathLength="1"/><path class="cx-comet" pathLength="1"/><path class="cx-comet c2" pathLength="1"/></svg><svg class="cx-ov"><g class="cx-natg"></g><g class="cx-nodes"></g></svg><div class="cx-labels"></div><div class="cx-lock" aria-hidden="true"><i></i><i></i><i></i><i></i><span></span></div><div class="cx-hud" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
}
export function nodeInner(w: CWil): Markup {
  const r = countRace(w),
    lead = r.top[0],
    pic = lead?.thumb ?? lead?.photo,
    st = w.st;
  const core =
    st === 'await' || !w.counted || !lead
      ? html`<circle class="dot" r="2.6"/>`
      : portraitOk(pic)
        ? html`<text class="ini" y="4.2" aria-hidden="true">${lead.ini}</text><image class="ph ${picClass(pic)}" href="${pic}" x="-12" y="-12" width="24" height="24" preserveAspectRatio="xMidYMid slice"/><circle class="rim" r="12"/>`
        : html`<text class="ini" y="4.2" aria-hidden="true">${lead.ini}</text>`;
  return html`<circle class="hit" r="30"/><circle class="halo" r="24"/><g class="tk"><circle r="20.5" pathLength="120"/></g><circle class="trk" r="15"/><circle class="arc" r="15" pathLength="100" stroke-dasharray="${f2(Math.min(100, r.p))} 100" transform="rotate(-90)"/><circle class="core" r="10.5"/>${core}`;
}
export const nodeMarkup = (w: CWil): Markup =>
  html`<path class="ln"/><circle class="pg" r="10.5"/><g class="in">${nodeInner(w)}</g>`;
export const seatHolders = (w: CWil, r: CRace): { open: boolean; held: CCand[] } => ({
  open: !!w.conflict || r.tied.length > 0,
  held: w.st === 'await' || !w.counted || (w.conflict && !r.tied.length) ? [] : r.top,
});
export function labelInner(w: CWil): Markup {
  const r = countRace(w),
    { open, held } = seatHolders(w, r);
  const head = html`<b>${w.n}</b><span class="pc mj-num">${w.unread ? '—' : pct(r.p)}</span>`;
  if (w.unread) return head;
  const sub =
    w.st === 'await' ? ct('stAwait') : open ? ct('cxTieS') : held.length ? null : ct('cStarting');
  return html`${head}${held.map((c) => html`<span class="ld el">${avatar(c)}<span lang="ar">${name(c)}</span></span>`)}${sub && html`<span class="ld">${sub}</span>`}`;
}
export function natLabelInner(gv: CGov): Markup {
  const s = countGov(gv, true);
  return html`<b>${name(gv)}</b><span class="pc mj-num">${s.known ? pct(s.p) : '—'}</span><i class="bar"><s style="--fill:${f1(s.p)}%"></s></i>`;
}
export function natGroups(): Markup {
  const dots = Object.keys(GEO.wilPt || {}).flatMap((gid) =>
    (GEO.wilPt[gid] || []).map(
      (x) =>
        html`<circle class="cx-wd" r="2" data-x="${x.c[0]}" data-y="${x.c[1]}" style="--d:${((seedOf(String(x.i)) % 37) / 10).toFixed(1)}"/>`,
    ),
  );
  return html`<g class="cx-nlines"></g><g class="cx-wds">${dots}</g><g class="cx-pings"></g>`;
}
export const natLine = (p: Readonly<Pt>, dx: number, dy: number): Markup =>
  html`<path d="M${f1(p[0])} ${f1(p[1])}L${f1(p[0] + dx * 0.72)} ${f1(p[1] + dy * 0.72)}"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="2.4"/>`;
export function lockReadout(gv: CGov): Markup {
  const s = countGov(gv);
  return html`<b>${name(gv)}</b> ${ct('cxLock', { n: s.n, p: s.known ? pct(s.p) : '—' })}`;
}
