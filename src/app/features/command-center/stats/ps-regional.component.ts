import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { PhoneTableComponent } from '../../../shared/ui/phone/phone-table.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { ps } from './phone-stats-strings';
import { PsListComponent } from './ps-list.component';
import { PsTPipe } from './ps-t.pipe';
import { StatsMemo } from './stats-memo';
import { LIST_BYS } from './stats.model';
import { StatsView } from './stats.view';

const FIRST = 5;

@Component({
  selector: 'section[psRegional]',
  imports: [PhoneTableComponent, PsListComponent, PsTPipe, SectionHeadComponent],
  host: { class: 'ps-card' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let under = view.under(); @let title = 'psList-' + under | psT;
    <div mjSecHead icon="pin" [heading]="title" [line]="'psListD-' + under | psT" [table]="memo.tables.list()" (tableChange)="memo.tables.list.set($event)"></div>
    <div class="ps-by" role="group" [attr.aria-label]="'psBy' | psT">@for (b of bys; track b) {<button type="button" [class.on]="memo.by() === b" [attr.aria-pressed]="memo.by() === b" (click)="memo.by.set(b)">{{ 'psBy-' + b | psT }}</button>}</div>
    @if (view.listAt(); as at) {<p class="ps-old" role="status">{{ 'figuresAt' | psT: { t: at } }}</p>}
    @if (view.rowsRead() === 'wait') {<p class="ps-none" role="status">{{ (under === 'vil' ? 'psWait' : 'psNotIn') | psT }}</p>}
    @else if (!view.list().length) {<p class="ps-none">{{ 'psNoVils' | psT }}</p>}
    @else if (memo.tables.list()) {<div mjTable [caption]="title" [heads]="heads()" [rows]="table()" [canPick]="true" (pick)="pick.emit(+$event)"></div>}
    @else {<ol psList [rows]="lines()" (pick)="pick.emit($event)"></ol>}
    @if (more()) {<button type="button" class="ps-more" aria-haspopup="dialog" (click)="view.vils.set(true)">{{ 'psVilsAll' | psT: { n: view.list().length } }}</button>}`,
})
export class PsRegionalComponent {
  readonly pick = output<number>();
  protected readonly view = inject(StatsView);
  protected readonly memo = inject(StatsMemo);
  protected readonly bys = LIST_BYS;
  protected readonly more = computed(
    () => this.view.under() === 'vil' && this.view.list().length > FIRST,
  );
  protected readonly lines = computed(() =>
    this.more() ? this.view.list().slice(0, FIRST) : this.view.list(),
  );
  protected readonly table = computed(() =>
    this.more() ? this.view.listTable().slice(0, FIRST) : this.view.listTable(),
  );
  protected readonly heads = computed(() => [
    ps('psName-' + this.view.under()),
    ps('psHVotes'),
    ps('psBy-turnout'),
    ps('psBy-women'),
  ]);
}
