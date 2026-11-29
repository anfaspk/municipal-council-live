import ar from '../../../assets/i18n/count-ar.json';
import en from '../../../assets/i18n/count-en.json';
import { fill, Params, t, tableOf } from './i18n';

const STR = tableOf(ar, en);
export function ct(key: string, params?: Params): string {
  const own = STR()[key];
  return own == null ? t(key, params) : fill(own, params);
}
