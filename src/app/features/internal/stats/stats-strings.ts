import { Pipe, type PipeTransform } from '@angular/core';
import ar from '../../../../assets/i18n/stats-ar.json';
import en from '../../../../assets/i18n/stats-en.json';
import { fill, type Params, t as common, tableOf } from '../../../core/i18n/i18n';

const STR = tableOf(ar, en);
export function stT(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : common(key, params);
}

@Pipe({ name: 'stT' })
export class StTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return stT(key, params);
  }
}
