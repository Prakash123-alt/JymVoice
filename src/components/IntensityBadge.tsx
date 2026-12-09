import { INTENSITY_LABEL } from '@/coach/messages';
import type { Intensity } from '@/coach/types';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';

import { Badge, type IconName, type Tone } from './ui';

const STYLE: Record<Intensity, { tone: Tone; icon: IconName }> = {
  GENTLE: { tone: 'container', icon: 'spa' },
  NORMAL: { tone: 'scene', icon: 'graphic-eq' },
  CHALLENGE: { tone: 'highlight', icon: 'bolt' },
};

/** GENTLE / NORMAL / CHALLENGE, with an icon so it never relies on colour alone. */
export function IntensityBadge({ intensity, suffix }: { intensity: Intensity; suffix?: string }) {
  const { t, lang } = useT();
  const name = pick(INTENSITY_LABEL[intensity], lang);
  const label = suffix ? `${name} · ${suffix}` : name;
  return <Badge label={label} tone={STYLE[intensity].tone} icon={STYLE[intensity].icon} accessibilityLabel={`${t('intensity')}: ${label}`} />;
}
