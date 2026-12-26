import { Pipe, PipeTransform } from '@angular/core';
import { Params } from '../../../core/i18n/i18n';
import { ph } from './ph-strings';
@Pipe({ name: 'phT' })
export class PhTPipe implements PipeTransform {
  transform(key: string, params?: Params): string {
    return ph(key, params);
  }
}
