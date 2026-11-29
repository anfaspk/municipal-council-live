import ar from '../../../../assets/i18n/winners-flow-ar.json';
import en from '../../../../assets/i18n/winners-flow-en.json';
import { fill, Params, tableOf } from '../../../core/i18n/i18n';
import { wt } from '../winners-strings';
const STR = tableOf(ar, en);
export function wf(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : wt(key, params);
}
