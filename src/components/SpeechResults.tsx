import { StyleSheet, View } from 'react-native';

import {
  compareTakes,
  tipsFor,
  type Comparison,
  type MetricKey,
  type SpeechAnalysis,
} from '@/audio-metrics/speech';
import type { Translate } from '@/i18n';
import { useT } from '@/i18n/useT';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText, Card, Eyebrow, Icon, Row, type IconName } from './ui';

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
      <Eyebrow>{t('measuredTitle')}</Eyebrow>
      {rows.map(({ key, v }) => (
        <Row key={key} style={styles.metricRow}>
          <AppText style={styles.flex}>{t(`m_${key}`)}</AppText>
          <AppText variant="bodyStrong" style={styles.tabular}>
            {formatValue(key, v, t)}
          </AppText>
        </Row>
      ))}
    </View>
  );
}

const VERDICT: Record<'better' | 'worse' | 'same', { icon: IconName; color: ColorName }> = {
  better: { icon: 'trending-up', color: 'success' },
  worse: { icon: 'trending-down', color: 'warning' },
  same: { icon: 'trending-flat', color: 'textMuted' },
};

/** Before → after for each measured value, marked better / worse / about the same. */
export function ComparisonCard({ before, after }: { before: SpeechAnalysis; after: SpeechAnalysis }) {
  const { t, lang } = useT();
  const rows = compareTakes(before, after, lang);
  const kind = (c: Comparison) => (c.better === null ? 'same' : c.better ? 'better' : 'worse');
  return (
    <Card padding="lg">
      <AppText variant="heading" accessibilityRole="header">
        {t('compareTitle')}
      </AppText>
      {rows.map((c) => {
        const k = kind(c);
        const before = formatValue(c.key, c.before, t);
        const after = formatValue(c.key, c.after, t);
        return (
          <View
            key={c.key}
            accessible
            accessibilityLabel={`${t(`m_${c.key}`)}: ${before} → ${after}, ${t(k)}`}
            style={styles.compareRow}
          >
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{t(`m_${c.key}`)}</AppText>
              <AppText variant="caption" color="textMuted" style={styles.tabular}>
                {before} → {after}
              </AppText>
            </View>
            <Row gap="xs">
              <Icon name={VERDICT[k].icon} size={20} color={VERDICT[k].color} />
              <AppText variant="caption" color={VERDICT[k].color === 'textMuted' ? 'textMuted' : 'text'}>
                {t(k)}
              </AppText>
            </Row>
          </View>
        );
      })}
      <AppText variant="caption" color="textMuted">
        {t('approxNote')}
      </AppText>
    </Card>
  );
}

export function TipsCard({ analysis }: { analysis: SpeechAnalysis }) {
  const { t, lang } = useT();
  return (
    <Card tone="highlight" padding="lg">
      <Row gap="sm">
        <Icon name="lightbulb-outline" />
        <AppText variant="heading" accessibilityRole="header">
          {t('tipsTitle')}
        </AppText>
      </Row>
      {tipsFor(analysis, lang).map((k) => (
        <Row key={k} gap="sm" style={styles.top}>
          <Icon name="check" size={18} />
          <AppText style={styles.flex}>{t(k)}</AppText>
        </Row>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'flex-start' },
  tabular: { fontVariant: ['tabular-nums'] },
  metricRow: { justifyContent: 'space-between', minHeight: 32 },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
});
