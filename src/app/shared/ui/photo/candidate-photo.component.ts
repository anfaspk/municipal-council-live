import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { PhotoPaths, PhotoRole } from '../../../domain/photo/photo-ladder';
import { PhotoFace } from './photo-state';

@Component({
  selector: 'span[mjPhoto], i[mjPhoto]',
  host: {
    class: 'mj-av',
    'aria-hidden': 'true',
    '[class.wait]': "face.state() === 'wait'",
    '[class.late]': "face.state() === 'late'",
  },
  template: `<b>{{ ini() }}</b>
    @if (face.url(); as u) {
      @if (!face.large()?.done()) {
        <img class="mj-pic" [class.on]="face.state() === 'shown'" [class.now]="face.now()" [src]="u" alt="" decoding="async" [attr.fetchpriority]="priority() ? 'high' : null" (load)="face.loaded($event.target)" (error)="face.failed()" />
      }
    }
    @if (face.large(); as lg) {
      @if (lg.got(); as g) {
        <img class="mj-pic lg" [class.on]="lg.on()" [class.now]="lg.now()" [src]="g.url" alt="" decoding="async" (load)="lg.loaded($event.target)" (error)="lg.failed()" />
      }
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CandidatePhotoComponent {
  readonly pics = input<PhotoPaths | null | undefined>(null);
  readonly ini = input.required<string>();
  readonly card = input(false, { transform: booleanAttribute });
  private readonly role = (): PhotoRole => (this.card() ? 'card' : 'list');
  readonly priority = input(false, { transform: booleanAttribute });
  protected readonly face = new PhotoFace(this.pics, this.role);
}
