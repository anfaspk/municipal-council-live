import ar from '../../../assets/i18n/meta-ar.json';
import en from '../../../assets/i18n/meta-en.json';
import { lang, type Lang } from '../../domain/locale';
import { tableOf, type Table } from './i18n';
import { applyLangDir } from './lang-dir';

export { applyLangDir };

let str: (() => Table) | undefined;
const OG_LOCALE: Record<Lang, string> = { ar: 'ar_OM', en: 'en_GB' };

export function applyLangMeta(doc: Document = document): void {
  applyLangDir(doc);
  const s = (str ??= tableOf(ar, en))(),
    title = s['metaTitle'] ?? '',
    about = s['metaAbout'] ?? '';
  doc.title = title;
  const meta: Record<string, string> = {
    description: s['metaDescription'] ?? '',
    'apple-mobile-web-app-title': s['metaAppTitle'] ?? '',
    'og:locale': OG_LOCALE[lang()],
    'og:site_name': s['metaSite'] ?? '',
    'og:title': title,
    'og:description': about,
    'twitter:title': title,
    'twitter:description': about,
  };
  for (const [k, v] of Object.entries(meta))
    doc.querySelector(`meta[name="${k}"],meta[property="${k}"]`)?.setAttribute('content', v);
}
