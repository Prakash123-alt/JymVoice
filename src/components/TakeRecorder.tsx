import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { BASELINE_SECONDS } from '@/audio/recordingOptions';
import type { SpeechAnalysis } from '@/audio-metrics/speech';
import { useStreamRecorder } from '@/audio/useStreamRecorder';
import { countWords } from '@/audio-metrics/speech';
import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';

import { LevelBar } from './LevelBar';
import { AnalysisSummary } from './SpeechResults';
import { RecordingPlayer } from './RecordingPlayer';
import { AppText, Button, Card } from './ui';

type Props = {
  title: string;
  instructions: string;
  sentence: string;
  saveLabel: string;
  /** Persist the take. Throwing keeps the user on this step with an error. */
  onSave: (take: { uri: string; durationMs: number; analysis: SpeechAnalysis }) => Promise<void>;
  maxSeconds?: number;
};

/** Record → listen back → re-record or keep. Used for both baseline and proof takes. */
export function TakeRecorder({ title, instructions, sentence, saveLabel, onSave, maxSeconds = BASELINE_SECONDS }: Props) {
  const t = useTheme();
  const { t: tr } = useT();
  const rec = useStreamRecorder(maxSeconds, countWords(sentence));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { phase } = rec;

  const save = async () => {
    if (phase.kind !== 'done') return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({ uri: phase.uri, durationMs: phase.durationMs, analysis: phase.analysis });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : tr('rcCouldNotSave'));
    } finally {
      setSaving(false);
    }
  };

  const remainingMs = maxSeconds * 1000 - rec.elapsedMs;

  return (
    <View style={{ gap: t.spacing.md }}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText color="textMuted">{instructions}</AppText>

      <Card>
        <AppText variant="caption" color="textMuted">
          {tr('rcReadAloud')}
        </AppText>
        <AppText variant="heading" style={styles.sentence}>
          “{sentence}”
        </AppText>
      </Card>

      {phase.kind === 'recording' && (
        <View style={{ gap: t.spacing.sm }} accessibilityLiveRegion="polite">
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: t.colors.recording }]} />
            <AppText variant="heading">{tr('rcRecording')}</AppText>
            <AppText variant="metric" style={styles.timer} accessibilityLabel={tr('rcSecondsLeft', { n: Math.ceil(remainingMs / 1000) })}>
              {formatClock(remainingMs + 999)}
            </AppText>
          </View>
          <LevelBar levelDb={rec.levelDb} />
          <Button label={tr('rcStop')} variant="danger" onPress={() => void rec.stop()} />
        </View>
      )}

      {(phase.kind === 'idle' || phase.kind === 'requesting') && (
        <Button
          label={tr('rcStart')}
          loading={phase.kind === 'requesting'}
          accessibilityHint={tr('rcUpTo', { n: maxSeconds })}
          onPress={() => void rec.start()}
        />
      )}

      {phase.kind === 'denied' && (
        <Card>
          <AppText variant="heading">{tr('rcMicOff')}</AppText>
          <AppText color="textMuted">{tr('rcMicOffBody')}</AppText>
          {phase.canAskAgain ? (
            <Button label={tr('tryAgain')} onPress={() => void rec.start()} />
          ) : (
            <Button label={tr('rcOpenSettings')} onPress={() => void Linking.openSettings()} />
          )}
        </Card>
      )}

      {phase.kind === 'error' && (
        <Card>
          <AppText color="danger" accessibilityRole="alert">
            {phase.code === 'tooShort' ? tr('rcTooShort') : (phase.message ?? tr('rcFailed'))}
          </AppText>
          <Button label={tr('rcRecordAgain')} onPress={() => void rec.start()} />
        </Card>
      )}

      {phase.kind === 'done' && (
        <View style={{ gap: t.spacing.sm }}>
          <RecordingPlayer key={phase.uri} id="take" uri={phase.uri} label={tr('rcYourTake')} durationMs={phase.durationMs} />
          <AnalysisSummary analysis={phase.analysis} />
          {saveError && (
            <AppText color="danger" accessibilityRole="alert">
              {saveError}
            </AppText>
          )}
          <Button label={saveLabel} loading={saving} onPress={() => void save()} />
          <Button label={tr('rcReRecord')} variant="secondary" disabled={saving} onPress={() => void rec.start()} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sentence: { fontSize: 19, lineHeight: 27 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  timer: { marginLeft: 'auto' },
});
