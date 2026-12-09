import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { TakeRecorder } from '@/components/TakeRecorder';
import { AppText, Button, Card, Screen } from '@/components/ui';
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

  return (
    <>
      <Stack.Screen
        options={{
          title: mode === 'quick' ? tr('wkTitleQuick') : tr('wkTitleFull'),
          headerLeft: () => <Button label={tr('close')} variant="ghost" onPress={() => router.back()} />,
        }}
      />
      <Screen scroll edges={['bottom']}>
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
            {warmupSteps.map((s, i) => (
              <Card key={s.id}>
                <AppText variant="heading">
                  {i + 1}. {tr(stepTitleKey(s.id, mode))} · {s.seconds}s
                </AppText>
                <AppText color="textMuted">{tr(stepSummaryKey(s.id, mode))}</AppText>
              </Card>
            ))}
            <AppText variant="caption" color="textMuted">
              {tr('wkWarmupNote')}
            </AppText>
            <Button label={tr('wkContinue')} onPress={() => goTo('proof')} />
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
    </>
  );
}

function stepTitleKey(id: ExerciseId, mode: WorkoutMode): UiKey {
  if (id === 'hum' && mode === 'quick') return 'wk_quiet_hum';
  return id === 'proof' ? 'wkProofTitle' : `wk_${id}`;
}

function stepSummaryKey(id: ExerciseId, mode: WorkoutMode): UiKey {
  if (id === 'hum' && mode === 'quick') return 'wk_quiet_hum_sum';
  if (id === 'phrases' && mode === 'quick') return 'wk_phrases_quick_sum';
  return id === 'proof' ? 'wkProofBody' : `wk_${id}_sum`;
}
