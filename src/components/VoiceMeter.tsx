import { useEffect } from 'react';
import { View } from 'react-native';

import { noteName, suggestAnswer, type MeasureKind, type TakeSummary } from '@/audio-metrics';
import { useVoiceMeter } from '@/audio/useVoiceMeter';
import { useT } from '@/i18n/useT';
import { useTheme } from '@/theme/useTheme';

import { LevelBar } from './LevelBar';
import { AppText, Badge, Button, Card, IconCircle, Row } from './ui';

export type Suggestion = 'yes' | 'mostly' | 'no' | null;

/**
 * Optional microphone check for an exercise: listens, then shows evenness /
 * pitch steadiness / range and suggests the yes / mostly / no answer.
 */
export function VoiceMeter({
  kind,
  onStart,
  onResult,
}: {
  kind: MeasureKind;
  onStart?: () => void;
  onResult: (summary: TakeSummary, suggestion: Suggestion) => void;
}) {
  const { t } = useT();
  const theme = useTheme();
  const { state, start, stop, reset } = useVoiceMeter();

  const summary = state.kind === 'done' ? state.summary : null;
  const suggestion = summary ? suggestAnswer(kind, summary) : null;

  useEffect(() => {
    if (summary) onResult(summary, suggestion);
  }, [summary, suggestion, onResult]);

  return (
    <Card padding="lg">
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap="sm" style={{ flex: 1 }}>
          <IconCircle name="mic" tone={state.kind === 'listening' ? 'recording' : 'alt'} />
          <AppText variant="bodyStrong" style={{ flex: 1 }}>
            {t('measureTitle')}
          </AppText>
        </Row>
        {state.kind === 'listening' ? <Badge label={t('micLive')} tone="recording" pulse /> : null}
      </Row>
      <AppText variant="caption" color="textMuted">
        {t('measureHint')}
      </AppText>

      {state.kind === 'listening' ? (
        <View style={{ gap: theme.spacing.sm, alignItems: 'center' }}>
          <LevelBar levelDb={state.levelDb} />
          <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
            {state.hz ? t('listeningNote', { note: noteName(state.hz) }) : ' '}
          </AppText>
          <Button label={t('measureStop')} icon="stop" variant="secondary" large style={{ alignSelf: 'stretch' }} onPress={stop} />
        </View>
      ) : null}

      {state.kind === 'denied' ? (
        <AppText color="danger" accessibilityRole="alert">
          {t('micDenied')}
        </AppText>
      ) : null}
      {state.kind === 'error' ? (
        <AppText color="danger" accessibilityRole="alert">
          {state.message}
        </AppText>
      ) : null}

      {summary ? (
        <Card tone="alt" style={{ gap: theme.spacing.xs }}>
          {summary.soundSeconds < 1 ? (
            <AppText>{t('tooQuiet')}</AppText>
          ) : (
            <>
              <AppText>{t('resultSound', { s: Math.round(summary.soundSeconds) })}</AppText>
              {kind === 'evenness' ? <AppText>{t('resultEvenness', { n: summary.evenness })}</AppText> : null}
              {kind !== 'evenness' && summary.medianHz && summary.pitchStdSemitones !== null ? (
                <AppText>
                  {t('resultPitch', { note: noteName(summary.medianHz), st: summary.pitchStdSemitones.toFixed(2) })}
                </AppText>
              ) : null}
              {kind === 'range' && summary.lowestHz && summary.highestHz ? (
                <AppText>
                  {t('resultRange', {
                    low: noteName(summary.lowestHz),
                    high: noteName(summary.highestHz),
                    n: summary.rangeSemitones ?? 0,
                  })}
                </AppText>
              ) : null}
              {suggestion ? <AppText variant="bodyStrong">{t('suggested', { a: t(suggestion) })}</AppText> : null}
            </>
          )}
          <AppText variant="caption" color="textMuted">
            {t('practiceFeedback')}
          </AppText>
        </Card>
      ) : null}

      {state.kind !== 'listening' ? (
        <Button
          label={summary ? t('measureAgain') : t('measureStart')}
          icon="mic"
          variant="secondary"
          large
          onPress={() => {
            reset();
            onStart?.();
            void start();
          }}
        />
      ) : null}
    </Card>
  );
}
