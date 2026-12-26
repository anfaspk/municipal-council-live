import type { PhoneTab } from '../../shared/ui/phone/phone-tabs';

export const BUILT_TABS: ReadonlySet<PhoneTab> = new Set<PhoneTab>([
  'dashboard',
  'stats',
  'wall',
  'interim',
  'winners',
  'compare',
  'voters',
]);
