import ar from '../../../assets/i18n/winners-ar.json';
import en from '../../../assets/i18n/winners-en.json';
import { fill, Params, t as common, tableOf } from '../../core/i18n/i18n';
const STR = tableOf(ar, en);
export function wt(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : common(key, params);
}
