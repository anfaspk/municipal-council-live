import { dirOf, lang } from '../../domain/locale';

export function applyLangDir(doc: Document = document): void {
  doc.documentElement.lang = lang();
  doc.documentElement.dir = dirOf();
}
