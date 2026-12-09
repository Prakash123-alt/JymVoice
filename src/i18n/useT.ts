import { useSettingsStore } from '@/state/settingsStore';

import { translator, type Lang, type Translate } from './index';

/** UI strings in the user's chosen language. */
export function useT(): { t: Translate; lang: Lang } {
  const lang = useSettingsStore((s) => s.language);
  return { t: translator(lang), lang };
}
