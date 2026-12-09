import { useEffect } from 'react';
import { View } from 'react-native';

import { noteName, suggestAnswer, type MeasureKind, type TakeSummary } from '@/audio-metrics';
import { useVoiceMeter } from '@/audio/useVoiceMeter';
import { useT } from '@/i18n/useT';
import { useTheme } from '@/theme/useTheme';

import { LevelBar } from './LevelBar';
import { AppText, Button, Card } from './ui';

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
    <Card>
      <AppText variant="heading">{t('measureTitle')}</AppText>
      <AppText variant="caption" color="textMuted">
        {t('measureHint')}
      </AppText>

      {state.kind === 'listening' ? (
        <View style={{ gap: theme.spacing.sm }}>
          <LevelBar levelDb={state.levelDb} />
          <AppText accessibilityLiveRegion="polite">
            {state.hz ? t('listeningNote', { note: noteName(state.hz) }) : ' '}
          </AppText>
          <Button label={t('measureStop')} variant="secondary" onPress={stop} />
        </View>
      ) : null}

      {state.kind === 'denied' ? <AppText color="danger">{t('micDenied')}</AppText> : null}
      {state.kind === 'error' ? <AppText color="danger">{state.message}</AppText> : null}

      {summary ? (
        <View style={{ gap: theme.spacing.xs }}>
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
              {suggestion ? <AppText variant="heading">{t('suggested', { a: t(suggestion) })}</AppText> : null}
            </>
          )}
        </View>
      ) : null}

      {state.kind !== 'listening' ? (
        <Button
          label={summary ? t('measureAgain') : t('measureStart')}
          variant="secondary"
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
