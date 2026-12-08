import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { VtTypesView } from '../../domain/voters/voters-view';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcSplitComponent } from './vc-split.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTableComponent } from './vc-table.component';
import { VcViewComponent } from './vc-view.component';
import { vc } from './voters-strings';
import { sexTable } from './voters-tables';

@Component({
  selector: 'section[vcSex]',
  imports: [VcTPipe, IconComponent, VcSplitComponent, VcTableComponent, VcViewComponent],
  template: `<header class="vc-ch">
      <div class="vc-cht">
        <span class="vc-ic" aria-hidden="true"><svg [mjIcon]="'people'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'vcSexT' | vcT }}</h3>
          <p class="mj-panel-title">{{ 'vcSexS' | vcT: { c: byName() } }}</p>
        </div>
      </div>
      <div class="vc-ch-end"><span vcView [(table)]="table"></span></div>
    </header>
    @if (table()) {
      <div vcTable [table]="rows()" [caption]="caption()"></div>
    } @else {
      <div vcSplit [view]="view()" [lit]="lit()" (pick)="pick.emit($event)"></div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcSexComponent {
  readonly view = input.required<VtTypesView>();
  readonly byName = input('');
  readonly lit = input<number | null>(null);
  readonly pick = output<number>();

  protected readonly table = signal(false);
  protected readonly rows = computed(() => sexTable(this.view(), this.lit()));
  protected readonly caption = computed(() => vc('vcSexS', { c: this.byName() }));
}
