import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { Age } from '../../../../domain/stats/age';
import { GlyphComponent } from '../../../../shared/ui/glyph.component';
import { IconComponent } from '../../../../shared/ui/icon.component';
import { DASH } from '../charts/chart';
import { DtTPipe } from '../dt-t.pipe';
import { vilFacts } from './vil.model';

@Component({
  selector: 'div.dt-facts[ages]',
  imports: [DtTPipe, GlyphComponent, IconComponent],
  template: `@let m = model();
<div class="dt-fact age"><i class="dt-fact-ic"><svg [mjIcon]="'layers'"></svg></i><span class="dt-fact-k">{{ 'dtTopAge' | dtT }}</span><b class="dt-fact-n mj-num">{{ m.all?.label ?? dash }}</b>@if (m.all; as x) {<span class="dt-fact-v mj-num">{{ x.share }} <small>{{ 'dtShareL' | dtT }}</small></span>}</div>
@for (k of sexes; track k) {
  <div class="dt-fact" [class]="k"><i class="dt-fact-ic"><span [mjGlyph]="k"></span></i><span class="dt-fact-k">{{ 'dtTopAge.' + k | dtT }}</span><b class="dt-fact-n mj-num">{{ m[k]?.label ?? dash }}</b>@if (m[k]; as x) {<span class="dt-fact-v mj-num">{{ x.share }} <small>{{ 'dtShareL.' + k | dtT }}</small></span>}</div>
}`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VilFactsComponent {
  readonly ages = input.required<Age | null>();
  protected readonly sexes = ['m', 'f'] as const;
  protected readonly dash = DASH;
  protected readonly model = computed(() => vilFacts(this.ages()));
}
