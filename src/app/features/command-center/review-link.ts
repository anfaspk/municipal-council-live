import { lang } from '../../domain/locale';
import { loadInternal, REVIEW_LINK } from '../../internal-entry';

export function reviewLink(): { href: string; label: string } | null {
  if (loadInternal === null || REVIEW_LINK === null) return null;
  const l = lang();
  return {
    href: REVIEW_LINK.path + (l === 'en' ? '?lang=en' : ''),
    label: REVIEW_LINK.label[l],
  };
}
