import ar from '../../../assets/i18n/ar.json';
import en from '../../../assets/i18n/en.json';
import { shape, unshape } from '../../domain/format';
import { intlTag, lang } from '../../domain/locale';

export type Params = Record<string, string | number>;
export type Table = Readonly<Record<string, string>>;

export function tableOf(arTable: Table, enTable: Table): () => Table {
  let both: Table | undefined;
  return () =>
    lang() === 'ar'
      ? arTable
      : (both ??= {
          ...arTable,
          ...Object.fromEntries(Object.entries(enTable).filter(([, v]) => v !== '')),
        });
}
const STR = tableOf(ar, en);

export function t(key: string, params?: Params): string {
  return fill(STR()[key] || key, params);
}

const iso = (v: string) => '\u2068' + v + '\u2069';
const RULES = new Map<string, Intl.PluralRules>();
const rules = (): Intl.PluralRules => {
  const tag = intlTag('text');
  let r = RULES.get(tag);
  if (!r) RULES.set(tag, (r = new Intl.PluralRules(tag)));
  return r;
};

export function plural(noun: string, n: number, shown = shape(String(n))): string {
  return form(noun, n).split('{n}').join(iso(shown));
}
const form = (noun: string, n: number) =>
  STR()[noun + '.' + rules().select(n)] ?? STR()[noun + '.other'] ?? '{n}';
const count = (v: string) => Number(unshape(v).replace(/,/g, ''));

const FIGURE = /^[+-]?[\d.,]+$/;
const valueOf = (v: string | number): string => {
  const s = String(v);
  return typeof v === 'number' || FIGURE.test(s) ? shape(s) : s;
};

export function fill(s: string, params?: Params): string {
  if (!params) return s;
  return s.replace(/\{(\w+)(?:\|(\w+))?\}/g, (piece, k: string, noun?: string) => {
    if (!Object.hasOwn(params, k)) return piece;
    const v = valueOf(params[k]!);
    return noun ? plural(noun, count(v), v) : iso(v);
  });
}

export interface TextPart {
  text: string;
  bold: boolean;
  key?: string;
}
export function tParts(
  key: string,
  params: Params,
  bold: readonly string[] = [],
  table: Table = STR(),
): TextPart[] {
  return (table[key] || STR()[key] || key)
    .split(/(\{\w+(?:\|\w+)?\})/)
    .filter((s) => s !== '')
    .flatMap((s): TextPart[] => {
      const m = /^\{(\w+)(?:\|(\w+))?\}$/.exec(s),
        k = m?.[1];
      if (k === undefined || !(k in params)) return [{ text: s, bold: false }];
      const v = valueOf(params[k]!),
        piece = { text: iso(v), bold: bold.includes(k), key: k };
      if (!m?.[2]) return [piece];
      return form(m[2], count(v))
        .split(/(\{n\})/)
        .filter((x) => x !== '')
        .map((x) => (x === '{n}' ? piece : { text: x, bold: false }));
    });
}
