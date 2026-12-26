import type { PhIconName } from './ph-icon.component';
import { ph } from './ph-strings';

export const PHONE_TABS = [
  'dashboard',
  'stats',
  'wall',
  'interim',
  'winners',
  'compare',
  'voters',
] as const;
export type PhoneTab = (typeof PHONE_TABS)[number];
export interface PhoneBarItem {
  id: PhoneTab;
  icon: PhIconName;
  label: string;
}
export const phoneTabs = (built: ReadonlySet<PhoneTab>): PhoneBarItem[] =>
  PHONE_TABS.filter((id) => built.has(id)).map((id) => ({
    id,
    icon: id,
    label: ph('phTab-' + id),
  }));
