import ar from '../../../../assets/i18n/count-flow-ar.json';
import en from '../../../../assets/i18n/count-flow-en.json';
import { ct } from '../../../core/i18n/count-strings';
import { fill, Params, tableOf } from '../../../core/i18n/i18n';
const STR = tableOf(ar, en);
export function cf(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : ct(key, params);
}
