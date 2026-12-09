import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { TakeRecorder } from '@/components/TakeRecorder';
import { AppText, Button, Card, ListRow, NumberDot, Screen, ScreenHeader } from '@/components/ui';
import { BASELINE_SENTENCE } from '@/content/scripts';
import { planFor, type ExerciseId } from '@/content/workoutPlan';
import { createSession, finishSession } from '@/db/repositories';
import type { WorkoutMode } from '@/db/types';
import { saveTake } from '@/services/recordings';
import { pick, type UiKey } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useWorkoutStore } from '@/state/workoutStore';
import { useTheme } from '@/theme/useTheme';

export default function Workout() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: WorkoutMode = params.mode === 'quick' ? 'quick' : 'full';
  const db = useSQLiteContext();
  const t = useTheme();
  const { t: tr, lang } = useT();
  const sentence = pick(BASELINE_SENTENCE, lang);

  const step = useWorkoutStore((s) => s.step);
  const begin = useWorkoutStore((s) => s.begin);
  const clear = useWorkoutStore((s) => s.clear);
  const goTo = useWorkoutStore((s) => s.goTo);
  const setSession = useWorkoutStore((s) => s.setSession);
  /** False once the session is finished/abandoned so leaving doesn't prompt. */
  const [guardExit, setGuardExit] = useState(true);

  useEffect(() => {
    begin(mode);
    return clear;
  }, [mode, begin, clear]);

  // Confirm before leaving mid-workout (close button, Android back, gestures).
  const disableExitGuard = usePreventRemove(guardExit, ({ repeat }) => {
    Alert.alert(tr('wkLeaveTitle'), tr('wkLeaveBody'), [
      { text: tr('keepGoing'), style: 'cancel' },
      {
        text: tr('leave'),
        style: 'destructive',
        onPress: () => {
          setGuardExit(false);
          const id = useWorkoutStore.getState().sessionId;
          const done = id !== null ? finishSession(db, id, 'abandoned') : Promise.resolve();
          void done.finally(repeat);
        },
      },
    ]);
  });

  const plan = planFor(mode);
  const warmupSteps = plan.filter((s) => s.id !== 'proof');

  const stages = [tr('wkStepBaseline'), tr('wkStepWarmup'), tr('wkStepCompare')];
  const stageIndex = step === 'baseline' ? 0 : step === 'warmup' ? 1 : 2;

  return (
    <Screen
      scroll
      header={
        <ScreenHeader
          back="close"
          eyebrow={tr('beforeAfter')}
          title={mode === 'quick' ? tr('wkTitleQuick') : tr('wkTitleFull')}
        />
      }
      footer={
        step === 'warmup' ? <Button label={tr('wkContinue')} icon="mic" onPress={() => goTo('proof')} /> : undefined
      }
    >
      <Card tone="scene" style={styles.stepper}>
        {stages.map((label, i) => (
          <View
            key={label}
            accessible
            style={[styles.stage, { opacity: i === stageIndex ? 1 : 0.75 }]}
            accessibilityLabel={`${tr('stepOf', { i: i + 1, n: stages.length })}: ${label}`}
          >
            <NumberDot n={i < stageIndex ? '✓' : i + 1} tone={i === stageIndex ? 'highlight' : 'surface'} size={28} />
            <AppText variant={i === stageIndex ? 'bodyStrong' : 'caption'}>{label}</AppText>
          </View>
        ))}
      </Card>

      {step === 'baseline' && (
        <TakeRecorder
          title={tr('wkBaselineTitle')}
          instructions={tr('wkBaselineBody')}
          sentence={sentence}
          saveLabel={tr('wkBaselineSave')}
          onSave={async (take) => {
            // Reuse the session if a previous save attempt created it.
            let id = useWorkoutStore.getState().sessionId;
            if (id === null) {
              id = (await createSession(db, mode)).id;
              setSession(id);
            }
            await saveTake(db, id, 'baseline', take);
            goTo('warmup');
          }}
        />
      )}

      {step === 'warmup' && (
        <View style={{ gap: t.spacing.md }}>
          <AppText variant="title" accessibilityRole="header">
            {tr('wkWarmup')}
          </AppText>
          <Card>
            {warmupSteps.map((s, i) => (
              <ListRow
                key={s.id}
                leading={<NumberDot n={i + 1} tone={i === 0 ? 'highlight' : 'surface'} />}
                title={tr(stepTitleKey(s.id, mode))}
                subtitle={tr(stepSummaryKey(s.id, mode))}
                trailing={
                  <AppText variant="caption" color="textMuted" style={styles.tabular}>
                    {s.seconds}s
                  </AppText>
                }
              />
            ))}
          </Card>
          <AppText variant="caption" color="textMuted">
            {tr('wkWarmupNote')}
          </AppText>
        </View>
      )}

      {step === 'proof' && (
        <TakeRecorder
          title={tr('wkProofTitle')}
          instructions={tr('wkProofBody')}
          sentence={sentence}
          saveLabel={tr('wkProofSave')}
          onSave={async (take) => {
            const id = useWorkoutStore.getState().sessionId;
            if (id === null) throw new Error(tr('wkSessionMissing'));
            await saveTake(db, id, 'proof', take);
            await finishSession(db, id, 'completed');
            setGuardExit(false);
            disableExitGuard();
            router.replace({ pathname: '/results/[sessionId]', params: { sessionId: String(id) } });
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

function stepTitleKey(id: ExerciseId, mode: WorkoutMode): UiKey {
  if (id === 'hum' && mode === 'quick') return 'wk_quiet_hum';
  return id === 'proof' ? 'wkProofTitle' : `wk_${id}`;
}

function stepSummaryKey(id: ExerciseId, mode: WorkoutMode): UiKey {
  if (id === 'hum' && mode === 'quick') return 'wk_quiet_hum_sum';
  if (id === 'phrases' && mode === 'quick') return 'wk_phrases_quick_sum';
  return id === 'proof' ? 'wkProofBody' : `wk_${id}_sum`;
}
