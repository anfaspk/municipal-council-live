import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../../core/i18n/i18n';
import { ps } from './phone-stats-strings';
@Pipe({ name: 'psT' })
export class PsTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return ps(key, params);
  }
}
