import { Pipe, PipeTransform } from '@angular/core';
import { digits, fmt, name, Named, pad2, pct, shape, sharePct } from '../../domain/format';

@Pipe({ name: 'fmt' })
export class FmtPipe implements PipeTransform {
  transform(n: number | null): string {
    return n === null ? '—' : fmt(n);
  }
}

@Pipe({ name: 'digits' })
export class DigitsPipe implements PipeTransform {
  transform(v: number | string | null | undefined, width?: 2): string {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return width === 2 ? pad2(v) : digits(v);
    return /^[#+-]?[\d.,]+$/.test(v) ? shape(v) : v;
  }
}

@Pipe({ name: 'pct' })
export class PctPipe implements PipeTransform {
  transform(x: number | null): string {
    return x === null ? '—' : pct(x);
  }
}

@Pipe({ name: 'share' })
export class SharePipe implements PipeTransform {
  transform(x: number | null): string {
    return sharePct(x);
  }
}

@Pipe({ name: 'name' })
export class NamePipe implements PipeTransform {
  transform(o: Named | null | undefined): string {
    return name(o);
  }
}
