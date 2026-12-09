import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import type { TakeSummary } from '@/audio-metrics';
import { withoutBreathAfter } from '@/coach/engine';
import { EXERCISES } from '@/coach/library';
import { MSG } from '@/coach/messages';
import type { FeedbackAnswer, SessionPlan } from '@/coach/types';
import { CountdownTimer } from '@/components/CountdownTimer';
import { DronePlayer, type DroneHandle } from '@/components/DronePlayer';
import { CheckRow } from '@/components/form';
import { VoiceMeter, type Suggestion } from '@/components/VoiceMeter';
import { AppText, Button, Card, Screen } from '@/components/ui';
import {
  finishCoachSession,
  getCoachSession,
  listFeedbackForSession,
  saveFeedback,
  updateCoachPlan,
} from '@/db/coachRepository';
import { pick, type Lang } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

const TTS_LANGUAGE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };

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
  const [measured, setMeasured] = useState<{ summary: TakeSummary; suggestion: Suggestion } | null>(null);
  const [speakNonce, setSpeakNonce] = useState(0);
  const drone = useRef<DroneHandle>(null);
  const profile = useSettingsStore((s) => s.profile);
  const readAloud = useSettingsStore((s) => s.readAloud);
  const setReadAloud = useSettingsStore((s) => s.setReadAloud);

  const onMeasured = useCallback((summary: TakeSummary, suggestion: Suggestion) => {
    setMeasured({ summary, suggestion });
  }, []);

  // Spoken guidance: say what is on screen whenever it changes.
  useEffect(() => {
    if (!readAloud || !plan) return;
    const ex = plan.blocks.flatMap((b) => b.exercises)[index];
    if (!ex) return;
    let text: string;
    if (phase === 'dizzy') text = pick(MSG.stopDizzyLive, lang);
    else if (phase === 'feedback') text = ex.feedback_question;
    else text = step === 0 ? `${ex.name}. ${ex.why} ${ex.steps[0] ?? ''}` : (ex.steps[step] ?? '');
    void Speech.stop();
    Speech.speak(text, { language: TTS_LANGUAGE[lang], rate: 0.95 });
  }, [readAloud, plan, index, step, phase, lang, speakNonce]);

  useEffect(() => () => void Speech.stop(), []);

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
    setMeasured(null);
  };

  const answer = async (a: FeedbackAnswer) => {
    setSaving(true);
    try {
      await saveFeedback(db, id, e.id, a, new Date(), measured?.summary ?? null);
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
    setMeasured(null);
  };

  const measureKind = EXERCISES[e.id].measure;
  const showDrone = !!profile?.useSaDrone && (block === 'resonance' || block === 'range' || block === 'cool_down');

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
        <CheckRow label={t('readAloud')} value={readAloud} onChange={(v) => void setReadAloud(db, v)} />
        {readAloud ? (
          <Button label={t('speakAgain')} variant="ghost" onPress={() => setSpeakNonce((n) => n + 1)} />
        ) : null}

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

                {showDrone ? <DronePlayer ref={drone} sa={profile?.saNote ?? 'C#'} /> : null}

                {measureKind ? (
                  <VoiceMeter
                    key={`meter-${id}-${index}`}
                    kind={measureKind}
                    onStart={() => drone.current?.pause()}
                    onResult={onMeasured}
                  />
                ) : null}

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
                {measured?.suggestion ? (
                  <AppText color="textMuted">{t('suggested', { a: t(measured.suggestion) })}</AppText>
                ) : null}
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                  {(['yes', 'mostly', 'no'] as const).map((a) => (
                    <Button
                      key={a}
                      label={t(a)}
                      variant={(measured?.suggestion ?? 'yes') === a ? 'primary' : 'secondary'}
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
