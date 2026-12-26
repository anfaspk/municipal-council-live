import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { PhoneSegComponent } from '../../../shared/ui/phone/phone-seg.component';
import { CfMapComponent } from './cf-map.component';
import type { CfLine } from './cf-screen';
import { cf } from './cf-strings';
import { CfTPipe } from './cf-t.pipe';
import { FILTER_OF } from './count-list.model';
import { CountView } from './count.view';
import { type PhoneSheet, SHEET_TITLE } from './phone.view';

@Component({
  selector: 'div[cfPhoneSheet]',
  imports: [CfMapComponent, CfTPipe, PhIconComponent, PhoneSegComponent],
  host: { class: 'cf-psheet' },
  template: `<h2 class="cf-psheet-h">{{ title() | cfT }}</h2>
    @switch (kind()) {
      @case ('map') {
        @defer (on immediate) {<div cfMap [govs]="view.store.govs" [gid]="gid()" (pickGov)="gov.emit($event)" (pickWil)="wil.emit($event)"></div>} @placeholder {<div class="cf-psheet-hold"></div>} @error {<p class="cf-wait">{{ 'cxdLoadingC' | cfT }}</p>}
        <ul class="cf-legend">@for (s of legend; track s) {<li [class]="'cf-st ' + s"><i class="cf-dot" aria-hidden="true"></i>{{ 'cfF-' + of[s] | cfT }}</li>}</ul>
      }
      @case ('tour') {
        <p class="cf-psheet-p">{{ 'cfWalkD' | cfT }}</p>
        <b class="cf-psheet-l" aria-hidden="true">{{ 'cfSecs' | cfT }}</b>
        <div mjPhoneSeg [label]="'cfSecs' | cfT" [items]="secItems()" [value]="'' + sec()" (valueChange)="secChange.emit(+$event)"></div>
        <button type="button" class="cf-opt" role="switch" [attr.aria-checked]="still()" [disabled]="osStill()" (click)="stillChange.emit(!still())"><span><b>{{ 'cfStill' | cfT }}</b><small>{{ 'cfStillD' | cfT }}</small></span><span class="cf-sw" [class.on]="still()" aria-hidden="true"><i></i></span></button>
        <button type="button" class="cf-btn gold cf-psheet-go" [attr.aria-label]="'cfPlayL' | cfT" (click)="start.emit()"><svg mjPhIcon="play"></svg>{{ 'cfPlay' | cfT }}</button>
      }
      @case ('updates') {
        @if (lines().length) {
          <ol class="cf-lines">@for (l of lines(); track l.id) {<li><i [class]="'cf-dot cf-st ' + l.st" aria-hidden="true"></i><span>{{ l.text }}</span><time class="mj-num">{{ l.t }}</time></li>}</ol>
        } @else {<p class="cf-wait">{{ 'cfActNone' | cfT }}</p>}
      }
    }`,
  styleUrl: './cf-phone-sheet.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfPhoneSheetComponent {
  protected readonly view = inject(CountView);
  readonly kind = input.required<PhoneSheet>();
  readonly lines = input<readonly CfLine[]>([]);
  readonly sec = input(10);
  readonly secsList = input<readonly number[]>([]);
  readonly still = input(false);
  readonly osStill = input(false);
  readonly secChange = output<number>();
  readonly stillChange = output<boolean>();
  readonly start = output<void>();
  readonly gov = output<string>();
  readonly wil = output<number>();
  protected readonly title = computed(() => SHEET_TITLE[this.kind()]);
  protected readonly secItems = computed(() =>
    this.secsList().map((s) => ({ v: String(s), label: cf('cfSecN', { n: s }) })),
  );
  protected readonly gid = computed(() => {
    const p = this.view.place();
    return p.k === 'nat' ? null : p.gid;
  });
  protected readonly legend = ['pend', 'count', 'await'] as const;
  protected readonly of = FILTER_OF;
}
