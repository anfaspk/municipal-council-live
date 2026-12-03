import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CCand, CSt, leftOf } from '../../../domain/count/count';
import { ct } from '../../../core/i18n/count-strings';
import { fmt, pctOf } from '../../../domain/format';
import { starPoints } from '../../../shared/ui/ornament';
import { markBroken, picLoaded, portraitOk, portraitReady } from '../../../shared/ui/portrait';
@Component({
  selector: 'i[countAvatar], span[countAvatar]',
  template: `@if (photo(); as p) {<b>{{ candidate().ini }}</b><img class="mj-pic" [class.on]="now()" [class.now]="now()" [src]="p" alt="" decoding="async" (load)="loaded($event)" (error)="failed()" />} @else {{{ candidate().ini }}}`,
  host: { class: 'cx-av', '[class.ph]': '!!photo()' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountAvatar {
  readonly candidate = input.required<CCand>({ alias: 'countAvatar' });
  readonly big = input(false, { transform: booleanAttribute });
  private readonly bad = signal<string | null>(null);
  protected readonly photo = computed(() => {
    const c = this.candidate(),
      p = (this.big() ? c.photo : c.thumb) ?? c.photo ?? c.thumb;
    return p !== this.bad() && portraitOk(p) ? p : null;
  });
  protected readonly now = computed(() => portraitReady(this.photo()));
  protected loaded(e: Event): void {
    picLoaded(e.target as Element);
  }
  protected failed(): void {
    markBroken(this.photo());
    this.bad.set(this.photo());
  }
}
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
@Component({
  selector: 'div.cx-th',
  template: `<span>{{ first() }}</span
    ><span>{{ text('cCounted') }}</span
    ><span>{{ text('cxUncounted') }}</span
    ><span class="m">{{ text('cxMale') }}</span
    ><span class="f">{{ text('cxFemale') }}</span
    ><span></span>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountTableHead {
  readonly first = input.required<string>();
  protected readonly text = ct;
}
