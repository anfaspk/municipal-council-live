import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../core/i18n/i18n';
import { vc } from './voters-strings';
@Pipe({ name: 'vcT' })
export class VcTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return vc(key, params);
  }
}
