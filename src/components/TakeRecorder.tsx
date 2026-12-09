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
import { AppText, Badge, Button, Card, Eyebrow, Icon, Row } from './ui';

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
      <View style={{ gap: t.spacing.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        <AppText color="textMuted">{instructions}</AppText>
      </View>

      <Card tone="scene" padding="lg">
        <Eyebrow>{tr('rcReadAloud')}</Eyebrow>
        <AppText variant="heading" style={styles.sentence}>
          “{sentence}”
        </AppText>
      </Card>

      {phase.kind === 'recording' && (
        <Card padding="lg" style={styles.centered}>
          <Badge label={tr('rcRecording')} tone="recording" pulse />
          <View style={styles.centered} accessibilityLiveRegion="polite">
            <AppText
              variant="timer"
              accessibilityLabel={tr('rcSecondsLeft', { n: Math.ceil(remainingMs / 1000) })}
            >
              {formatClock(remainingMs + 999)}
            </AppText>
            <AppText variant="caption" color="textMuted" style={styles.tabular}>
              {formatClock(maxSeconds * 1000)}
            </AppText>
          </View>
          <LevelBar levelDb={rec.levelDb} />
          <Button
            label={tr('rcStop')}
            icon="stop"
            variant="recording"
            large
            style={styles.stretch}
            onPress={() => void rec.stop()}
          />
        </Card>
      )}

      {(phase.kind === 'idle' || phase.kind === 'requesting') && (
        <Button
          label={tr('rcStart')}
          icon="mic"
          large
          loading={phase.kind === 'requesting'}
          accessibilityHint={tr('rcUpTo', { n: maxSeconds })}
          onPress={() => void rec.start()}
        />
      )}

      {phase.kind === 'denied' && (
        <Card tone="danger" padding="lg">
          <Row gap="sm">
            <Icon name="mic-off" />
            <AppText variant="bodyStrong" style={styles.flex}>
              {tr('rcMicOff')}
            </AppText>
          </Row>
          <AppText>{tr('rcMicOffBody')}</AppText>
          {phase.canAskAgain ? (
            <Button label={tr('tryAgain')} icon="refresh" onPress={() => void rec.start()} />
          ) : (
            <Button label={tr('rcOpenSettings')} icon="settings" onPress={() => void Linking.openSettings()} />
          )}
        </Card>
      )}

      {phase.kind === 'error' && (
        <Card tone="danger" padding="lg">
          <Row gap="sm" style={styles.top}>
            <Icon name="error-outline" />
            <AppText accessibilityRole="alert" style={styles.flex}>
              {phase.code === 'tooShort' ? tr('rcTooShort') : (phase.message ?? tr('rcFailed'))}
            </AppText>
          </Row>
          <Button label={tr('rcRecordAgain')} icon="mic" onPress={() => void rec.start()} />
        </Card>
      )}

      {phase.kind === 'done' && (
        <Card padding="lg" style={{ gap: t.spacing.md }}>
          <RecordingPlayer key={phase.uri} id="take" uri={phase.uri} label={tr('rcYourTake')} durationMs={phase.durationMs} />
          <AnalysisSummary analysis={phase.analysis} />
          {saveError && (
            <AppText color="danger" accessibilityRole="alert">
              {saveError}
            </AppText>
          )}
          <Button label={saveLabel} icon="arrow-forward" loading={saving} onPress={() => void save()} />
          <Button label={tr('rcReRecord')} icon="replay" variant="secondary" disabled={saving} onPress={() => void rec.start()} />
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sentence: { fontSize: 20, lineHeight: 28 },
  centered: { alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
  tabular: { fontVariant: ['tabular-nums'] },
  flex: { flex: 1 },
  top: { alignItems: 'flex-start' },
});
