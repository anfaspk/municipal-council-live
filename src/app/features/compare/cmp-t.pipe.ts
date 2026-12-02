import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../core/i18n/i18n';
import { cmp } from './compare-strings';
@Pipe({ name: 'cmpT' })
export class CmpTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return cmp(key, params);
  }
}
