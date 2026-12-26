import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../core/i18n/i18n';
import { ip } from './ip-strings';
@Pipe({ name: 'ipT' })
export class IpTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return ip(key, params);
  }
}
