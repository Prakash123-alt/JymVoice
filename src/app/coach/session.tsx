import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import { withoutBreathAfter } from '@/coach/engine';
import { MSG } from '@/coach/messages';
import type { FeedbackAnswer, SessionPlan } from '@/coach/types';
import { CountdownTimer } from '@/components/CountdownTimer';
import { AppText, Button, Card, Screen } from '@/components/ui';
import {
  finishCoachSession,
  getCoachSession,
  listFeedbackForSession,
  saveFeedback,
  updateCoachPlan,
} from '@/db/coachRepository';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useTheme } from '@/theme/useTheme';

type Phase = 'exercise' | 'feedback' | 'dizzy';

/** Live mode: one exercise and one instruction at a time; a quick question after each. */
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { t, lang } = useT();
  const theme = useTheme();

  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>('exercise');
  const [saving, setSaving] = useState(false);
  /** False once finished or stopped, so leaving doesn't prompt. */
  const [guardExit, setGuardExit] = useState(true);

  // Load the plan and resume at the first exercise without an answer.
  useEffect(() => {
    void (async () => {
      const session = await getCoachSession(db, id);
      if (!session) return;
      const answered = await listFeedbackForSession(db, id);
      const flat = session.plan.blocks.flatMap((b) => b.exercises);
      const firstOpen = flat.findIndex((e) => !answered.has(e.id));
      setPlan(session.plan);
      setIndex(firstOpen === -1 ? Math.max(0, flat.length - 1) : firstOpen);
    })();
  }, [db, id]);

  const disableGuard = usePreventRemove(guardExit, ({ repeat }) => {
    Alert.alert(t('leaveTitle'), t('leaveBody'), [
      { text: t('keepGoing'), style: 'cancel' },
      {
        text: t('leave'),
        style: 'destructive',
        onPress: () => {
          setGuardExit(false);
          void finishCoachSession(db, id, 'abandoned').finally(repeat);
        },
      },
    ]);
  });

  if (!plan) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const flat = plan.blocks.flatMap((b) => b.exercises.map((e) => ({ block: b.block, e })));
  const current = flat[index];
  if (!current) return null;
  const { block, e } = current;
  const lastStep = e.steps.length - 1;

  const leaveTo = (go: () => void) => {
    setGuardExit(false);
    disableGuard();
    go();
  };

  const goNext = async () => {
    if (index + 1 >= flat.length) {
      await finishCoachSession(db, id, 'completed');
      leaveTo(() => router.replace({ pathname: '/coach/done', params: { id } }));
      return;
    }
    setIndex(index + 1);
    setStep(0);
    setPhase('exercise');
  };

  const answer = async (a: FeedbackAnswer) => {
    setSaving(true);
    try {
      await saveFeedback(db, id, e.id, a);
      await goNext();
    } finally {
      setSaving(false);
    }
  };

  const stopForPain = () => {
    void finishCoachSession(db, id, 'stopped').then(() =>
      leaveTo(() => router.replace({ pathname: '/coach/stop', params: { reason: 'red_flag' } })),
    );
  };

  const onDizzy = async () => {
    // Drop the remaining breath work, then rest until steady.
    const trimmed = withoutBreathAfter(plan, index);
    await updateCoachPlan(db, trimmed);
    setPlan(trimmed);
    setPhase('dizzy');
  };

  const continueAfterDizzy = () => {
    const nextFlat = plan.blocks.flatMap((b) => b.exercises);
    // The exercise we were on is skipped (not answered); move to the next one, if any.
    const pos = nextFlat.findIndex((x) => x.id === e.id);
    const nextIndex = pos === -1 ? index : pos + 1;
    if (nextIndex >= nextFlat.length) {
      void finishCoachSession(db, id, 'completed').then(() =>
        leaveTo(() => router.replace({ pathname: '/coach/done', params: { id } })),
      );
      return;
    }
    setIndex(nextIndex);
    setStep(0);
    setPhase('exercise');
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t(`block_${block}` as const),
          headerLeft: () => <Button label={t('close')} variant="ghost" onPress={() => router.back()} />,
        }}
      />
      <Screen scroll edges={['bottom']}>
        <AppText variant="caption" color="textMuted">
          {t('exerciseOf', { i: index + 1, n: flat.length })}
        </AppText>

        {phase === 'dizzy' ? (
          <Card>
            <AppText variant="title" accessibilityRole="header">
              {t('dizzyTitle')}
            </AppText>
            <AppText>{pick(MSG.stopDizzyLive, lang)}</AppText>
            <Button label={t('steadyContinue')} onPress={continueAfterDizzy} />
          </Card>
        ) : (
          <>
            <AppText variant="title" accessibilityRole="header">
              {e.name}
            </AppText>
            <Card>
              <AppText variant="caption" color="textMuted">
                {t('why')}
              </AppText>
              <AppText>{e.why}</AppText>
              {e.equipment[0] !== 'none' ? (
                <AppText color="textMuted">
                  {t('needs', { items: e.equipment.map((x) => t(`eq_${x}` as const)).join(', ') })}
                </AppText>
              ) : null}
            </Card>

            {phase === 'exercise' ? (
              <>
                <Card>
                  <AppText variant="caption" color="textMuted">
                    {t('stepOf', { i: step + 1, n: e.steps.length })}
                  </AppText>
                  <AppText variant="heading" accessibilityLiveRegion="polite">
                    {e.steps[step]}
                  </AppText>
                  <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    <Button
                      label={t('prevStep')}
                      variant="ghost"
                      disabled={step === 0}
                      onPress={() => setStep(step - 1)}
                    />
                    {step < lastStep ? (
                      <Button label={t('nextStep')} style={{ flex: 1 }} onPress={() => setStep(step + 1)} />
                    ) : null}
                  </View>
                </Card>

                <Card>
                  <AppText variant="caption" color="textMuted">
                    {t('feelThis')}
                  </AppText>
                  <AppText>{e.sensory_cue}</AppText>
                </Card>

                <Card>
                  <AppText variant="caption" color="textMuted">
                    {t('watchOut')}
                  </AppText>
                  {e.watch_out_for.map((w) => (
                    <AppText key={w}>• {w}</AppText>
                  ))}
                </Card>

                <CountdownTimer key={`${id}-${index}`} seconds={e.duration_seconds} />

                <Button
                  label={t('doneNext')}
                  variant={step < lastStep ? 'secondary' : 'primary'}
                  onPress={() => setPhase('feedback')}
                />
              </>
            ) : (
              <Card>
                <AppText variant="caption" color="textMuted">
                  {t('quickQuestion')}
                </AppText>
                <AppText variant="heading">{e.feedback_question}</AppText>
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  {(['yes', 'mostly', 'no'] as const).map((a) => (
                    <Button
                      key={a}
                      label={t(a)}
                      variant={a === 'yes' ? 'primary' : 'secondary'}
                      style={{ flex: 1 }}
                      disabled={saving}
                      onPress={() => void answer(a)}
                    />
                  ))}
                </View>
              </Card>
            )}
          </>
        )}

        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
          <Button label={t('stopPain')} variant="danger" onPress={stopForPain} />
          {phase !== 'dizzy' ? <Button label={t('feelDizzy')} variant="secondary" onPress={() => void onDizzy()} /> : null}
        </View>
      </Screen>
    </>
  );
}
