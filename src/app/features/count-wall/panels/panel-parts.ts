import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CSt, leftOf } from '../../../domain/count/count';
import { CResult } from '../../../domain/count/result';
import { ct } from '../../../core/i18n/count-strings';
import { fmt, pctOf } from '../../../domain/format';
import { starPoints } from '../../../shared/ui/ornament';

@Component({
  selector: 'svg[countStar]',
  template: '<svg:polygon [attr.points]="points" />',
  host: { class: 'star', viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountStar {
  protected readonly points = starPoints(12, 12, 11);
}
@Component({
  selector: 'svg[countStatus]',
  template: `@let g = geometry();
    <svg:circle
      [attr.cx]="g.h"
      [attr.cy]="g.h"
      [attr.r]="g.r"
      [attr.class]="status() === 'await' ? 'o' : status() === 'count' ? 't' : 'd'"
    />
    @if (status() === 'count') {
      <svg:path class="a" [attr.d]="g.arc" />
    } @else if (status() !== 'await') {
      <svg:path [attr.d]="g.tick" />
    }`,
  host: {
    '[class]': "'cxg ' + status()",
    '[attr.width]': 'size()',
    '[attr.height]': 'size()',
    '[attr.viewBox]': "'0 0 ' + size() + ' ' + size()",
    '[style.--sw]': 'geometry().sw',
    'aria-hidden': 'true',
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountStatus {
  readonly status = input.required<CSt>({ alias: 'countStatus' });
  readonly size = input(16);
  protected readonly geometry = computed(() => {
    const h = this.size() / 2,
      r = this.size() * 0.38,
      f = (n: number) => n.toFixed(2);
    return {
      h,
      r: f(r),
      sw: f(Math.max(1.2, this.size() / 11)) + 'px',
      arc: `M${h} ${f(h - r)}A${f(r)} ${f(r)} 0 1 1 ${f(h - r)} ${h}`,
      tick: `M${f(h - r * 0.48)} ${f(h + r * 0.02)}l${f(r * 0.36)} ${f(r * 0.36)}l${f(r * 0.62)} ${f(-r * 0.7)}`,
    };
  });
}
@Component({
  selector: 'div[countStats]',
  template: `<div class="cx-st c">
      <span>{{ text(prefix() === 'w' ? 'cCountedW' : 'cCounted') }}</span
      ><b [class]="'mj-num cx-' + prefix() + 'c'" [attr.data-fig]="key('counted')">{{ num(counted()) }}</b
      ><em [class]="'mj-num cx-' + prefix() + 'p'" [attr.data-fig]="key('cP')">{{
        part(counted())
      }}</em>
    </div>
    <div class="cx-st l">
      <span>{{ text(prefix() === 'w' ? 'cxUncountedW' : 'cxUncounted') }}</span
      ><b [class]="'mj-num cx-' + prefix() + 'l'" [attr.data-fig]="key('left')">{{ num(left()) }}</b
      ><em>{{ text('cOfCast', { v: num(cast()) }) }}</em>
    </div>
    <div class="cx-st m">
      <span>{{ text('cxMaleV') }}</span
      ><b class="mj-num" [attr.data-fig]="key('m')">{{ num(gender().m) }}</b
      ><em>{{ part(gender().m) }}</em>
    </div>
    <div class="cx-st f">
      <span>{{ text('cxFemaleV') }}</span
      ><b class="mj-num" [attr.data-fig]="key('f')">{{ num(gender().f) }}</b
      ><em>{{ part(gender().f) }}</em>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountStats {
  readonly counted = input.required<number>();
  readonly cast = input.required<number>();
  readonly gender = input.required<{ m: number; f: number }>();
  readonly known = input(true);
  readonly prefix = input('x');
  readonly fig = input('');
  protected readonly text = ct;
  protected left(): number {
    return leftOf({ cast: this.cast(), counted: this.counted() });
  }
  protected num(n: number): string {
    return this.known() ? fmt(n) : '—';
  }
  protected part(n: number): string {
    return this.known() ? pctOf(n, this.cast()) : '—';
  }
  protected key(k: string): string | null {
    return this.fig() ? this.fig() + '.' + k : null;
  }
}

export const RESULT_TEXT: Record<CResult, string> = {
  ready: 'cxResReady',
  conflict: 'cxResTie',
  published: 'cxResPub',
};

@Component({
  selector: 'span[countResult]',
  template: `@if (step() === 'conflict') {<i aria-hidden="true"></i>} @else {<svg
        [countStatus]="step() === 'published' ? 'decl' : 'pend'"
        [size]="14"
      ></svg>}<span>{{ text(words[step()]) }}</span>`,
  imports: [CountStatus],
  host: { '[class]': "'cx-res ' + step()" },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountResult {
  readonly step = input.required<CResult>({ alias: 'countResult' });
  protected readonly text = ct;
  protected readonly words = RESULT_TEXT;
}

@Component({
  selector: 'div.cx-th',
  template: `<span>{{ first() }}</span
    ><span>{{ text('cCounted') }}</span
    >@if (!final()) {<span>{{ text('cxUncounted') }}</span
    >}<span class="m">{{ text('cxMale') }}</span
    ><span class="f">{{ text('cxFemale') }}</span
    >@if (final()) {<span class="s">{{ text('cxStatus') }}</span
    >}<span></span>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountTableHead {
  readonly first = input.required<string>();
  readonly final = input(false);
  protected readonly text = ct;
}
