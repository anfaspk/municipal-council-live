import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { VtList } from '../../domain/voters/voters';
import { VtShow, VtTypesView } from '../../domain/voters/voters-view';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcBarsComponent } from './vc-bars.component';
import { VcRingComponent } from './vc-ring.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTableComponent } from './vc-table.component';
import { VcViewComponent } from './vc-view.component';
import { vc } from './voters-strings';
import { catTable } from './voters-tables';

@Component({
  selector: 'section[vcCat]',
  imports: [
    VcTPipe,
    IconComponent,
    VcRingComponent,
    VcBarsComponent,
    VcTableComponent,
    VcViewComponent,
  ],
  template: `<header class="vc-ch">
      <div class="vc-cht">
        <span class="vc-ic" aria-hidden="true"><svg [mjIcon]="list() === 'work' ? 'badge' : 'layers'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ title() }}</h3>
          <p class="mj-panel-title">{{ 'vcCatS' | vcT }}</p>
        </div>
      </div>
      <div class="vc-ch-end"><span vcView [(table)]="table"></span></div>
    </header>
    @if (table()) {
      <div vcTable [table]="rows()" [caption]="title()"></div>
    } @else {
      <div class="vc-cat-b">
        <div vcRing [view]="view()" [list]="list()" [lit]="lit()"></div>
        <ol vcBars [list]="list()" [view]="view()" [show]="show()" [lit]="lit()" (pick)="pick.emit($event)"></ol>
      </div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcCatComponent {
  readonly list = input.required<VtList>();
  readonly view = input.required<VtTypesView>();
  readonly show = input<VtShow>('count');
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly table = signal(false);
  protected readonly title = computed(() => vc(this.list() === 'work' ? 'vcWorkT' : 'vcEduT'));
  protected readonly rows = computed(() => catTable(this.view(), this.lit()));
}
