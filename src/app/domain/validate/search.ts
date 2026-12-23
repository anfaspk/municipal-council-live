import { cleanText } from './text';

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍]/g;
const LETTERS: Readonly<Record<string, string>> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ى: 'ي',
  ئ: 'ي',
  ؤ: 'و',
  ة: 'ه',
};
const SWAP = new RegExp('[' + Object.keys(LETTERS).join('') + ']', 'g');
const DIGITS = /[٠-٩۰-۹]/g;
/* The official English names mark ayn and hamza with ‘ ’ (AL ‘AMIRAT, SAMA’IL): a search
   typed without them, or with a plain ' or `, still finds the place. */
const QUOTES = /[\u2018\u2019\u02BE\u02BF\u0027\u0060\u00B4]/g;

export function normalizeAr(s: string): string {
  return cleanText(s)
    .replace(MARKS, '')
    .replace(SWAP, (c) => LETTERS[c]!)
    .replace(DIGITS, (d) => String((d.charCodeAt(0) & 0xf) % 10))
    .replace(QUOTES, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
