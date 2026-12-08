import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { hourStr } from '../../domain/format';
import { Voters } from '../../domain/voters/voters';
import { SEX_M, stackCols, VtFilters, VtRange } from '../../domain/voters/voters-view';
import { GlyphComponent } from '../../shared/ui/glyph.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { VcHoursComponent } from './vc-hours.component';
import { VcTPipe } from './vc-t.pipe';
import { VcTableComponent } from './vc-table.component';
import { VcViewComponent } from './vc-view.component';
import { vc } from './voters-strings';
import { hoursTable } from './voters-tables';
import { seriesOf, shareOf } from './voters.model';

@Component({
  selector: 'section[vcHrs]',
  imports: [
    VcTPipe,
    IconComponent,
    GlyphComponent,
    VcHoursComponent,
    VcTableComponent,
    VcViewComponent,
  ],
  template: `<header class="vc-ch">
      <div class="vc-cht">
        <span class="vc-ic" aria-hidden="true"><svg [mjIcon]="'trend'"></svg></span>
        <div>
          <h3 class="mj-micro gold">{{ 'vcHrsT' | vcT }}</h3>
          <p class="mj-panel-title">{{ sub() }}</p>
        </div>
      </div>
      <div class="vc-ch-end">
        <span class="vc-tabs" role="group" [attr.aria-label]="'vcStack' | vcT">
          <button type="button" [attr.aria-pressed]="f().stack === 'type'" (click)="set.emit({ stack: 'type' })">{{ byName() }}</button>
          <button type="button" [attr.aria-pressed]="f().stack === 'sex'" (click)="set.emit({ stack: 'sex' })">{{ 'vcSexK' | vcT }}</button>
        </span>
        <span class="vc-tabs" role="group" [attr.aria-label]="'vcHrsMode' | vcT">
          <button type="button" [attr.aria-pressed]="f().hm === 'each'" (click)="set.emit({ hm: 'each' })">{{ 'vcEach' | vcT }}</button>
          <button type="button" [attr.aria-pressed]="f().hm === 'cum'" (click)="set.emit({ hm: 'cum' })">{{ 'vcCum' | vcT }}</button>
          <button type="button" [attr.aria-pressed]="f().hm === 'mix'" (click)="set.emit({ hm: 'mix' })">{{ 'vcMix' | vcT }}</button>
        </span>
        <span vcView [(table)]="table"></span>
      </div>
    </header>
    @if (!cols().length) {
      <p class="vc-empty">{{ 'vcNoHours' | vcT }}</p>
    } @else if (table()) {
      <div vcTable [table]="rows()" [caption]="'vcHrsT' | vcT"></div>
    } @else {
      <div
        vcHours
        [cols]="cols()"
        [series]="series()"
        [mode]="f().hm"
        [aria]="aria()"
        [lit]="f().lit"
        [range]="range()"
        (pick)="pick.emit($event)"
        (rangeChange)="rangeChange.emit($event)"
      ></div>
    }
    <footer class="vc-hfoot">
      <div class="vc-legend">
        @for (s of series(); track s.id) {
          @if (s.type) {
            <button
              type="button"
              [class.dim]="f().lit !== null && f().lit !== s.id"
              [attr.aria-pressed]="f().lit === s.id"
              [style.--c]="s.color"
              (click)="pick.emit(s.id)"
            >
              <i></i>{{ s.label }}
            </button>
          } @else {
            <span class="vc-lg-sex" [style.--c]="s.color"><span class="vc-lg-g" [mjGlyph]="s.id === male ? 'm' : 'f'"></span>{{ s.label }}</span>
          }
        }
      </div>
      @if (peaks().length) {
        <ul class="vc-peaks" [attr.aria-label]="'vcPeaks' | vcT">
          @for (p of peaks(); track p.id) {
            <li [style.--c]="p.color" [class.dim]="f().lit !== null && f().lit !== p.id && p.type">
              <i></i><b>{{ p.label }}</b>{{ 'vcPeakAt' | vcT: { h: p.hour, p: p.share } }}
            </li>
          }
        </ul>
      }
      <p class="vc-note">
        @if (has8()) {
          <span class="vc-h8-note"><i aria-hidden="true">i</i>{{ 'vcPeakNote' | vcT: { h: h8 } }}</span>
        }
        <span class="vc-hint">{{ 'vcDragHint' | vcT }}</span>
      </p>
    </footer>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcHrsComponent {
  readonly data = input.required<Voters>();
  readonly f = input.required<VtFilters>();
  readonly range = input<VtRange | null>(null);
  readonly byName = input('');
  readonly pick = output<number>();
  readonly rangeChange = output<VtRange | null>();
  readonly set = output<Partial<VtFilters>>();

  protected readonly h8 = hourStr(8);
  protected readonly male = SEX_M;
  protected readonly table = signal(false);
  protected readonly series = computed(() => seriesOf(this.data()[this.f().by], this.f().stack));
  protected readonly cols = computed(() => {
    const f = this.f();
    return stackCols(this.data(), f.by, f.sex, f.stack, f.hm);
  });
  protected readonly rows = computed(() => hoursTable(this.cols(), this.series(), this.f().hm));
  protected readonly has8 = computed(() => this.cols().some((c) => c.h === 8 && c.sum > 0));
  protected readonly sub = computed(() => {
    const f = this.f(),
      by = f.stack === 'sex' ? vc('vcSexK') : this.byName();
    return vc(f.hm === 'cum' ? 'vcHrsCumS' : f.hm === 'mix' ? 'vcHrsMixS' : 'vcHrsEachS', {
      c: by,
    });
  });
  protected readonly aria = computed(() =>
    vc('vcHrsAria', { c: this.f().stack === 'sex' ? vc('vcSexK') : this.byName() }),
  );
  protected readonly peaks = computed(() => {
    const f = this.f(),
      each = stackCols(this.data(), f.by, f.sex, f.stack, 'each');
    return this.series().flatMap((s, j) => {
      const ns = each.map((c) => c.parts[j] ?? 0),
        max = Math.max(0, ...ns),
        sum = ns.reduce((a, x) => a + x, 0);
      if (!max) return [];
      return [{ ...s, hour: hourStr(each[ns.indexOf(max)]!.h), share: shareOf(max, sum) }];
    });
  });
}
