import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  output,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { digits } from '../../../domain/format';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { SheetComponent } from '../../../shared/ui/sheet/sheet.component';
import { DetailState } from '../detail/detail.state';
import { filterVillages } from '../detail/wil/villages.model';
import { ps } from './phone-stats-strings';
import { PsListComponent } from './ps-list.component';
import { PsTPipe } from './ps-t.pipe';
import { StatsView } from './stats.view';

@Component({
  selector: 'div[psVillages]',
  imports: [PhIconComponent, PsListComponent, PsTPipe, SheetComponent],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog mjSheet [label]="title()" [open]="open()" (openChange)="view.vils.set($event)" (closed)="filled.set(false)">@if (filled()) {<div class="ps-sheet">
    <h2>{{ title() }}</h2>
    <label class="ps-q"><svg mjPhIcon="search"></svg><input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" [value]="q()" [placeholder]="'psSearch' | psT" [attr.aria-label]="'psSearch' | psT" (input)="q.set($any($event.target).value)" (keydown.enter)="$any($event.target).blur()"></label>
    <p class="ps-shown" role="status">{{ view.villages() ? shown() : ('psWait' | psT) }}</p>
    @if (rows().length) {<ol psList [rows]="rows()" [moves]="false" (pick)="pick.emit($event)"></ol>} @else if (view.villages()) {<p class="ps-none">{{ (q() ? 'psNoMatch' : 'psNoVils') | psT }}</p>}</div>}</dialog>`,
})
export class PsVillagesComponent {
  readonly pick = output<number>();
  protected readonly view = inject(StatsView);
  protected readonly q = inject(DetailState).vilQ;
  protected readonly open = signal(false);
  protected readonly filled = signal(false);
  protected readonly title = computed(() => ps('psVilsT', { w: this.view.title() }));
  protected readonly rows = computed(() => {
    const ids = new Set(filterVillages(this.view.villages() ?? [], this.q()).map((v) => v.id));
    return this.view.list().filter((r) => ids.has(r.id));
  });
  protected readonly shown = computed(() =>
    ps('psShown', { n: digits(this.rows().length), m: digits(this.view.list().length) }),
  );

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      const on = this.view.vils();
      untracked(() => {
        if (on) this.filled.set(true);
        if (on) afterNextRender(() => this.open.set(this.view.vils()), { injector });
        else this.open.set(false);
      });
    });
  }
}
