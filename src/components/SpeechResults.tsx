import { View } from 'react-native';

import {
  compareTakes,
  tipsFor,
  type Comparison,
  type MetricKey,
  type SpeechAnalysis,
} from '@/audio-metrics/speech';
import type { Translate } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useTheme } from '@/theme/useTheme';

import { AppText, Card } from './ui';

function formatValue(key: MetricKey, v: number, t: Translate): string {
  switch (key) {
    case 'wpm':
      return t('m_wpm_unit', { v: Math.round(v) });
    case 'meanDb':
    case 'dropoffDb':
      return `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`;
    case 'pitchStdSemitones':
      return t('m_pitch_unit', { v: v.toFixed(1) });
    default:
      return String(Math.round(v));
  }
}

const ROWS: MetricKey[] = ['wpm', 'pauseCount', 'meanDb', 'dropoffDb', 'pitchStdSemitones', 'fillerCount'];

/** The measured values of one take, as a compact list. */
export function AnalysisSummary({ analysis }: { analysis: SpeechAnalysis }) {
  const { t } = useT();
  const theme = useTheme();
  const rows = ROWS.flatMap((key) => {
    const v = analysis[key];
    return v === null ? [] : [{ key, v }];
  });
  if (rows.length === 0 || analysis.speakingSeconds === 0) return null;
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption" color="textMuted">
        {t('measuredTitle')}
      </AppText>
      {rows.map(({ key, v }) => (
        <AppText key={key}>
          {t(`m_${key}`)}: <AppText color="textMuted">{formatValue(key, v, t)}</AppText>
        </AppText>
      ))}
    </View>
  );
}

/** Before → after for each measured value, marked better / worse / about the same. */
export function ComparisonCard({ before, after }: { before: SpeechAnalysis; after: SpeechAnalysis }) {
  const { t, lang } = useT();
  const theme = useTheme();
  const rows = compareTakes(before, after, lang);
  const verdict = (c: Comparison) => (c.better === null ? t('same') : c.better ? t('better') : t('worse'));
  const color = (c: Comparison): 'textMuted' | 'accent' | 'danger' =>
    c.better === null ? 'textMuted' : c.better ? 'accent' : 'danger';
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t('compareTitle')}
      </AppText>
      {rows.map((c) => (
        <View key={c.key} style={{ gap: 2, marginBottom: theme.spacing.xs }}>
          <AppText>{t(`m_${c.key}`)}</AppText>
          <AppText color="textMuted">
            {formatValue(c.key, c.before, t)} → {formatValue(c.key, c.after, t)} ·{' '}
            <AppText color={color(c)}>{verdict(c)}</AppText>
          </AppText>
        </View>
      ))}
      <AppText variant="caption" color="textMuted">
        {t('approxNote')}
      </AppText>
    </Card>
  );
}

export function TipsCard({ analysis }: { analysis: SpeechAnalysis }) {
  const { t, lang } = useT();
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t('tipsTitle')}
      </AppText>
      {tipsFor(analysis, lang).map((k) => (
        <AppText key={k}>• {t(k)}</AppText>
      ))}
    </Card>
  );
}
