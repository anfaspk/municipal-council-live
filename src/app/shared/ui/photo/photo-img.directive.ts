import { booleanAttribute, Directive, effect, ElementRef, inject, input } from '@angular/core';
import { PhotoPaths, PhotoRole } from '../../../domain/photo/photo-ladder';
import { PhotoFace } from './photo-state';

@Directive({
  selector: 'img[mjPhotoImg]',
  exportAs: 'mjPhotoImg',
  host: {
    decoding: 'async',
    '(load)': 'face.loaded($event.target)',
    '(error)': "face.failed($any($event.target)?.getAttribute('src'))",
  },
})
export class PhotoImgDirective {
  readonly pics = input<PhotoPaths | null | undefined>(null, { alias: 'mjPhotoImg' });
  readonly card = input(false, { transform: booleanAttribute });
  private readonly role = (): PhotoRole => (this.card() ? 'card' : 'list');
  readonly priority = input(false, { transform: booleanAttribute });
  readonly lazy = input(false, { transform: booleanAttribute });
  protected readonly face = new PhotoFace(this.pics, this.role);
  readonly state = this.face.state;
  readonly url = this.face.url;
  readonly now = this.face.now;

  constructor() {
    const img = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement;
    effect(() => {
      set(img, 'fetchpriority', this.priority() ? 'high' : null);
      set(img, 'loading', this.lazy() ? 'lazy' : null);
    });
    effect(() => {
      const u = this.face.drawn();
      if (u) img.setAttribute('src', u);
      else img.removeAttribute('src');
    });
    let off: HTMLImageElement | null = null;
    effect(() => {
      const lg = this.face.large(),
        g = lg?.got(),
        on = lg?.on();
      if (!lg || !g || on) {
        off = null;
        return;
      }
      if (off?.getAttribute('src') === g.url) return;
      const im = (off = new Image());
      im.decoding = 'async';
      im.onload = () => lg.loaded(im);
      im.onerror = () => {
        if (off === im) lg.failed();
      };
      im.src = g.url;
    });
  }
}

function set(el: Element, name: string, v: string | null): void {
  if (v === null) el.removeAttribute(name);
  else el.setAttribute(name, v);
}
