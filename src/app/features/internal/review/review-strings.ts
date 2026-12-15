import { Pipe, type PipeTransform } from '@angular/core';
import ar from '../../../../assets/i18n/review-ar.json';
import en from '../../../../assets/i18n/review-en.json';
import { fill, type Params, t as common, tableOf } from '../../../core/i18n/i18n';

const STR = tableOf(ar, en);
export function rvT(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : common(key, params);
}

@Pipe({ name: 'rvT' })
export class RvTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return rvT(key, params);
  }
}
