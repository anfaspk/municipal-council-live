import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CmpElection } from '../../domain/compare/compare';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { CmpColsComponent } from './cmp-cols.component';
import { CmpDataTableComponent } from './cmp-data-table.component';
import { CmpTPipe } from './cmp-t.pipe';
import { CmpViewComponent } from './cmp-view.component';
import { cmp } from './compare-strings';
import { ageColumns, agesTable } from './compare-panels.model';
import { colorOf, labelOf } from './compare.model';

type Who = 't' | 'm' | 'f';

@Component({
  selector: 'section[cmpAges]',
  imports: [
    CmpTPipe,
    GlyphComponent,
    IconComponent,
    CmpColsComponent,
    CmpDataTableComponent,
    CmpViewComponent,
  ],
  template: `<header class="cmp-ch">
      <div class="cmp-cht">
        <span class="cmp-ic" aria-hidden="true"><svg [mjIcon]="'layers'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'cmpAgesT' | cmpT }}</h3>
          <p class="mj-panel-title">{{ 'cmpAgesS' | cmpT }}</p>
        </div>
      </div>
      <div class="cmp-ch-end">
        <div class="cmp-tabs cmp-who" role="group" [attr.aria-label]="'cmpAgesWho' | cmpT">
          @for (w of whos; track w.id) {
            <button type="button" [attr.aria-pressed]="who() === w.id" (click)="who.set(w.id)">
              @if (w.id !== 't') {
                <span [mjGlyph]="w.id" [class.m]="w.id === 'm'" [class.f]="w.id === 'f'"></span>
              }
              {{ w.key | cmpT }}
            </button>
          }
        </div>
        <span cmpView [(table)]="table"></span>
      </div>
    </header>
    @if (table()) {
      <div cmpDataTable [table]="rows()" [caption]="'cmpAgesT' | cmpT"></div>
    } @else {
      <div cmpCols [chart]="chart()" [aria]="aria"></div>
    }
    <footer class="cmp-hfoot">
      <div class="cmp-legend">
        @for (e of els(); track e.code) {
          <span [style.--c]="color(e)"><i></i>{{ label(e) }}</span>
        }
      </div>
      <p class="cmp-note">{{ 'cmpAgeNote' | cmpT }}</p>
    </footer>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CmpAgesComponent {
  readonly els = input.required<readonly CmpElection[]>();
  protected readonly whos: readonly { id: Who; key: string }[] = [
    { id: 't', key: 'cmpAll' },
    { id: 'm', key: 'cmpMen' },
    { id: 'f', key: 'cmpWomen' },
  ];
  protected readonly who = signal<Who>('t');
  protected readonly table = signal(false);
  protected readonly aria = cmp('cmpAgesAria');
  protected readonly chart = computed(() => ageColumns(this.els(), this.who()));
  protected readonly rows = computed(() => agesTable(this.els(), this.who()));
  protected color(e: CmpElection): string {
    return colorOf(e.code);
  }
  protected label(e: CmpElection): string {
    return labelOf(e);
  }
}
