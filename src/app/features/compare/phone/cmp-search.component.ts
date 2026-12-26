import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { type FoundPlace, placeSearch } from '../../../domain/places/search';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { CmpTPipe } from '../cmp-t.pipe';

@Component({
  selector: 'div[cmpSearch]',
  imports: [CmpTPipe, PhIconComponent],
  host: {
    class: 'cmp-q',
    '(focusin)': 'open.set(true)',
    '(focusout)': 'open.set(false)',
    '(keydown.escape)': 'escape($event)',
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg mjPhIcon="search"></svg>
    <input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" [value]="q()" [placeholder]="'cmpSearch' | cmpT" [attr.aria-label]="'cmpSearch' | cmpT" (input)="q.set($any($event.target).value)" (keydown.enter)="first()">
    @if (shown()) {
      <div class="cmp-found" (mousedown)="$event.preventDefault()">
        @if (found().length) {<ul>@for (p of found(); track p.kind + p.id) {<li><button type="button" (click)="choose(p)"><svg [mjPhIcon]="p.kind === 'gov' ? 'map' : 'town'"></svg><span><b>{{ p.name }}</b><small>{{ p.kind === 'gov' ? ('cmpKindGov' | cmpT) : ('cmpKindWil' | cmpT: { g: p.gov }) }}</small></span></button></li>}</ul>}
        @else {<p>{{ 'cmpNoMatch' | cmpT }}</p>}
      </div>
    }
    <p class="mj-sr" role="status">{{ said() }}</p>`,
})
export class CmpSearchComponent {
  readonly pick = output<FoundPlace>();
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly q = signal('');
  protected readonly open = signal(false);
  protected readonly found = computed(() => placeSearch(this.q()));
  protected readonly shown = computed(() => this.open() && !!this.q().trim());
  protected readonly said = computed(() => (this.shown() ? (this.found()[0]?.name ?? '') : ''));

  protected first(): void {
    const p = this.found()[0];
    if (p) this.choose(p);
  }
  protected choose(p: FoundPlace): void {
    this.q.set('');
    this.host.querySelector('input')?.blur();
    this.pick.emit(p);
  }
  protected escape(e: Event): void {
    if (!this.q()) return;
    e.preventDefault();
    this.q.set('');
  }
}
