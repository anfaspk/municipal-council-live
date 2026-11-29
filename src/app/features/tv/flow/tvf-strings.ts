import ar from '../../../../assets/i18n/tv-flow-ar.json';
import en from '../../../../assets/i18n/tv-flow-en.json';
import { fill, Params, TextPart, tParts, tableOf } from '../../../core/i18n/i18n';
import { t as tv } from '../../../shared/ui/tv-strings';
const STR = tableOf(ar, en);
export function tvf(key: string, params?: Params): string {
  const value = STR()[key];
  return value ? fill(value, params) : tv(key, params);
}
export const tvfParts = (key: string, params: Params, bold: readonly string[] = []): TextPart[] =>
  tParts(key, params, bold, STR());
