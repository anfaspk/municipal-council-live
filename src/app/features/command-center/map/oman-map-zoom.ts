export interface ZoomLayers {
  host: HTMLElement;
  svg: SVGElement;
  labels: HTMLElement;
  under: readonly SVGElement[];
}
export const FADED = 0.24;
const NEAR = 0.8;
const THERE = 0.96;

export class MapZoom {
  constructor(private readonly l: ZoomLayers) {}

  start(into: boolean): void {
    const { host, svg, labels, under } = this.l;
    host.classList.remove('wil-on');
    host.classList.toggle('is-out', !into);
    if (into) [host, svg, labels, ...under].forEach((e) => e.classList.add('is-drill'));
    else svg.classList.remove('is-drill');
    svg.classList.toggle('is-far', !into);
  }
  step(into: boolean, k: number): void {
    const { host, svg, labels, under } = this.l;
    if (into) host.classList.toggle('wil-on', k > NEAR);
    else {
      if (k > NEAR) {
        labels.classList.remove('is-drill');
        svg.classList.remove('is-far');
      }
      if (k > THERE) under.forEach((e) => e.classList.remove('is-drill'));
    }
  }
  end(into: boolean): void {
    if (!into) this.l.host.classList.remove('is-drill', 'is-out');
  }
}
