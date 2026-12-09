import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { TakeRecorder } from '@/components/TakeRecorder';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { BASELINE_SENTENCE } from '@/content/scripts';
import { planFor } from '@/content/workoutPlan';
import { createSession, finishSession } from '@/db/repositories';
import type { WorkoutMode } from '@/db/types';
import { saveTake } from '@/services/recordings';
import { useWorkoutStore } from '@/state/workoutStore';
import { useTheme } from '@/theme/useTheme';

export default function Workout() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: WorkoutMode = params.mode === 'quick' ? 'quick' : 'full';
  const db = useSQLiteContext();
  const t = useTheme();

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
    Alert.alert('Leave this warm-up?', 'Anything you recorded so far stays on your phone.', [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Leave',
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
          title: mode === 'quick' ? 'Quick warm-up' : 'Daily warm-up',
          headerLeft: () => <Button label="Close" variant="ghost" onPress={() => router.back()} />,
        }}
      />
      <Screen scroll edges={['bottom']}>
        {step === 'baseline' && (
          <TakeRecorder
            title="First, your baseline"
            instructions="Read the sentence at your normal pace and volume. You'll record it again at the end."
            sentence={BASELINE_SENTENCE}
            saveLabel="Keep it & start warm-up"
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
              Warm-up
            </AppText>
            {warmupSteps.map((s, i) => (
              <Card key={s.id}>
                <AppText variant="heading">
                  {i + 1}. {s.title} · {s.seconds}s
                </AppText>
                <AppText color="textMuted">{s.summary}</AppText>
              </Card>
            ))}
            <AppText variant="caption" color="textMuted">
              Guided, timed steps with live meters are added in Phase 3.
            </AppText>
            <Button label="Continue to re-record" onPress={() => goTo('proof')} />
          </View>
        )}

        {step === 'proof' && (
          <TakeRecorder
            title="Now, the proof"
            instructions="Read the same sentence again. We'll put it next to your baseline."
            sentence={BASELINE_SENTENCE}
            saveLabel="See my before & after"
            onSave={async (take) => {
              const id = useWorkoutStore.getState().sessionId;
              if (id === null) throw new Error('Session missing — please restart the warm-up.');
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
