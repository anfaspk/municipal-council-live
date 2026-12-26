import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { LiveTextDirective } from '../../../shared/motion/live.directive';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { BarsComponent } from '../../../shared/ui/phone/bars.component';
import type { PhIconName } from '../../../shared/ui/phone/ph-icon.component';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhoneSegComponent, type PhoneSegItem } from '../../../shared/ui/phone/phone-seg.component';
import { PhoneTableComponent } from '../../../shared/ui/phone/phone-table.component';
import { SectionHeadComponent } from '../../../shared/ui/phone/section-head.component';
import { ps } from './phone-stats-strings';
import { PsTPipe } from './ps-t.pipe';
import { StatsMemo } from './stats-memo';
import type { HoursLook } from './stats.model';
import { StatsView } from './stats.view';

type Kind = 'hours' | 'ages' | 'towers';
const ICONS: Record<Kind, PhIconName> = { hours: 'clock', ages: 'people', towers: 'town' };

@Component({
  selector: 'section[psChart]',
  imports: [
    BarsComponent,
    GlyphComponent,
    LiveTextDirective,
    PhIconComponent,
    PhoneSegComponent,
    PhoneTableComponent,
    PsTPipe,
    SectionHeadComponent,
  ],
  host: { '[class]': "'ps-card ' + kind()" },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let w = words(); @let table = memo.tables[kind()];
    <div mjSecHead [icon]="icon()" [heading]="w.title" [line]="w.line" [table]="table()" (tableChange)="table.set($event)"></div>
    @if (kind() === 'hours' && has()) {<div mjPhoneSeg [label]="w.title" [items]="looks" [value]="memo.hours()" (valueChange)="look($event)"></div>}
    @if (kind() === 'towers' && view.listAt(); as at) {<p class="ps-old">{{ 'figuresAt' | psT: { t: at } }}</p>}
    @if (!has()) {<p class="ps-none">{{ none() | psT }}</p>}
    @else if (table()) {<div mjTable [caption]="w.title" [heads]="heads()" [rows]="card().rows"></div>}
    @else {<div mjBars [label]="w.said" [groups]="card().groups" [raised]="kind() !== 'hours' || memo.hours() === '3d'" liveIntro></div>
      @if (kind() === 'towers') {<ol class="ps-legend">@for (l of view.towers().legend; track l.id) {<li><i [style.--c]="l.color"></i>{{ l.n }}. {{ l.name }}</li>}</ol>}
      @else {<p class="ps-sexes"><span class="m"><span mjGlyph="m"></span><i [class.hours]="kind() === 'hours'"></i>{{ 'psMen' | psT }} <b [mjLive]="both().men"></b></span><span class="f"><span mjGlyph="f"></span><i [class.hours]="kind() === 'hours'"></i>{{ 'psWomen' | psT }} <b [mjLive]="both().women"></b></span></p>}}
    @if (kind() === 'hours') {@if (view.hours().peak; as p) {<p class="ps-peak"><svg mjPhIcon="clock"></svg><span>{{ p.text }}</span><b [mjLive]="p.share"></b></p>}}`,
})
export class PsChartComponent {
  readonly kind = input.required<Kind>();
  protected readonly view = inject(StatsView);
  protected readonly memo = inject(StatsMemo);
  protected readonly icon = computed(() => ICONS[this.kind()]);
  protected readonly looks: PhoneSegItem[] = [
    { v: 'hour', label: ps('psPerHour') },
    { v: '3d', label: ps('ps3d') },
    { v: 'sum', label: ps('psSum') },
  ];
  protected readonly card = computed(() => this.view[this.kind()]());
  protected readonly both = computed(() =>
    this.kind() === 'ages' ? this.view.ages() : this.view.hours(),
  );
  protected readonly has = computed(() =>
    this.kind() === 'ages'
      ? this.view.ages().groups.length > 0
      : this.kind() === 'hours'
        ? this.view.hours().groups.length > 0
        : this.view.rowsRead() === 'in' && (this.view.now().voted.t ?? 0) > 0,
  );
  protected readonly none = computed(() =>
    this.kind() === 'ages'
      ? 'psAges0'
      : (this.kind() === 'hours' ? this.view.ready() : this.view.rowsRead() === 'in')
        ? 'psHours0'
        : 'psNotIn',
  );
  protected readonly words = computed(() => {
    const k = this.kind(),
      wil = this.view.level() !== 'nat';
    if (k === 'hours')
      return {
        title: ps('psHours'),
        line: ps(this.memo.hours() === 'sum' ? 'psHoursSumD' : 'psHoursD'),
        said: ps('psHoursL'),
      };
    if (k === 'ages') return { title: ps('psAges'), line: ps('psAgesD'), said: ps('psAgesL') };
    return {
      title: ps(wil ? 'psTowersWil' : 'psTowersGov'),
      line: ps(wil ? 'psTowersWilD' : 'psTowersGovD'),
      said: ps('psTowersL'),
    };
  });
  protected readonly heads = computed(() =>
    this.kind() === 'towers'
      ? [ps('psName-' + this.view.under()), ps('psHVotes'), ps('share')]
      : [
          ps(this.kind() === 'hours' ? 'psHour' : 'psAge'),
          ps('psMen'),
          ps('psWomen'),
          ps('psTotal'),
        ],
  );
  protected look(v: string): void {
    this.memo.hours.set(v as HoursLook);
  }
}
