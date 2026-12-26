import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../../core/i18n/i18n';
import { pd } from './phone-dash-strings';
@Pipe({ name: 'pdT' })
export class PdTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return pd(key, params);
  }
}
