import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import type { TakeSummary } from '@/audio-metrics';
import { withoutBreathAfter } from '@/coach/engine';
import { EXERCISES } from '@/coach/library';
import { MSG } from '@/coach/messages';
import type { FeedbackAnswer, SessionPlan } from '@/coach/types';
import { CountdownTimer } from '@/components/CountdownTimer';
import { DronePlayer, type DroneHandle } from '@/components/DronePlayer';
import { IntensityBadge } from '@/components/IntensityBadge';
import { VoiceMeter, type Suggestion } from '@/components/VoiceMeter';
import {
  AppText,
  Button,
  Card,
  Eyebrow,
  Icon,
  IconButton,
  IconCircle,
  LoadingScreen,
  Row,
  Screen,
  ScreenHeader,
  StepDots,
} from '@/components/ui';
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

  if (!plan) return <LoadingScreen />;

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

  const safetyRow = (
    <Row gap="sm">
      <Button label={t('stopPain')} icon="pan-tool" variant="danger" style={styles.flex} onPress={stopForPain} />
      {phase !== 'dizzy' ? (
        <Button label={t('feelDizzy')} variant="outline" style={styles.flex} onPress={() => void onDizzy()} />
      ) : null}
    </Row>
  );

  const header = (
    <ScreenHeader
      title={e.name}
      back="close"
      backLabel={t('endSession')}
      center={
        <View style={[styles.flex, styles.centerItems, { gap: theme.spacing.xs }]}>
          <Eyebrow color="secondary" center>
            {`${t(`block_${block}` as const)} · ${t('exerciseOf', { i: index + 1, n: flat.length })}`}
          </Eyebrow>
          <StepDots index={index} count={flat.length} label={t('exerciseOf', { i: index + 1, n: flat.length })} />
        </View>
      }
    />
  );

  if (phase === 'dizzy') {
    return (
      <Screen
        scroll
        header={header}
        footer={<Button label={t('steadyContinue')} icon="arrow-forward" large onPress={continueAfterDizzy} />}
      >
        <Card tone="scene" padding="lg">
          <IconCircle name="self-improvement" />
          <AppText variant="title" accessibilityRole="header">
            {t('dizzyTitle')}
          </AppText>
          <AppText>{pick(MSG.stopDizzyLive, lang)}</AppText>
        </Card>
        {safetyRow}
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      header={header}
      footer={
        phase === 'exercise' ? (
          <>
            <Button
              label={t('doneNext')}
              icon="arrow-forward"
              large
              variant={step < lastStep ? 'secondary' : 'primary'}
              onPress={() => setPhase('feedback')}
            />
            {safetyRow}
          </>
        ) : (
          safetyRow
        )
      }
    >
      <View style={[styles.centerItems, { gap: theme.spacing.xs }]}>
        <AppText variant="title" center accessibilityRole="header">
          {e.name}
        </AppText>
        <AppText color="textMuted" center>
          {e.why}
        </AppText>
      </View>

      {phase === 'exercise' ? (
        <>
          <Card padding="lg">
            <Row style={styles.between}>
              <Eyebrow>{t('stepOf', { i: step + 1, n: e.steps.length })}</Eyebrow>
              <IntensityBadge intensity={plan.intensity} />
            </Row>
            <AppText variant="heading" accessibilityLiveRegion="polite" style={styles.instruction}>
              {e.steps[step]}
            </AppText>
            {e.steps.length > 1 ? (
              <Row gap="sm">
                <Button
                  label={t('prevStep')}
                  icon="chevron-left"
                  variant="outline"
                  large
                  disabled={step === 0}
                  onPress={() => setStep(step - 1)}
                />
                {step < lastStep ? (
                  <Button label={t('nextStep')} icon="chevron-right" variant="highlight" large style={styles.flex} onPress={() => setStep(step + 1)} />
                ) : null}
              </Row>
            ) : null}
          </Card>

          <Card padding="lg">
            <CountdownTimer key={`${id}-${index}`} seconds={e.duration_seconds} />
          </Card>

          <View style={{ gap: theme.spacing.sm }} accessibilityLabel={t('sessionControls')}>
            <Row gap="sm">
              <Button
                label={t('readAloud')}
                icon={readAloud ? 'volume-up' : 'volume-off'}
                variant={readAloud ? 'highlight' : 'secondary'}
                selected={readAloud}
                style={styles.flex}
                onPress={() => void setReadAloud(db, !readAloud)}
              />
              {readAloud ? (
                <IconButton icon="replay" label={t('speakAgain')} onPress={() => setSpeakNonce((n) => n + 1)} />
              ) : null}
            </Row>
            {showDrone ? <DronePlayer ref={drone} sa={profile?.saNote ?? 'C#'} /> : null}
          </View>

          {measureKind ? (
            <VoiceMeter
              key={`meter-${id}-${index}`}
              kind={measureKind}
              onStart={() => drone.current?.pause()}
              onResult={onMeasured}
            />
          ) : null}

          <Card>
            <AppText>
              <AppText variant="bodyStrong" color="secondary">
                {t('feelThis')}:{' '}
              </AppText>
              {e.sensory_cue}
            </AppText>
            <Eyebrow>{t('watchOut')}</Eyebrow>
            {e.watch_out_for.map((w) => (
              <Row key={w} gap="sm" style={styles.top}>
                <Icon name="warning-amber" size={18} color="warning" />
                <AppText variant="caption" style={styles.flex}>
                  {w}
                </AppText>
              </Row>
            ))}
            {e.equipment[0] !== 'none' ? (
              <AppText variant="caption" color="textMuted">
                {t('needs', { items: e.equipment.map((x) => t(`eq_${x}` as const)).join(', ') })}
              </AppText>
            ) : null}
          </Card>
        </>
      ) : (
        <Card padding="lg">
          <Eyebrow center>{t('quickQuestion')}</Eyebrow>
          <AppText variant="heading" center>
            {e.feedback_question}
          </AppText>
          {measured?.suggestion ? (
            <AppText color="textMuted" center>
              {t('suggested', { a: t(measured.suggestion) })}
            </AppText>
          ) : null}
          <Row gap="sm">
            {(['yes', 'mostly', 'no'] as const).map((a) => {
              const suggested = (measured?.suggestion ?? 'yes') === a;
              return (
                <Button
                  key={a}
                  label={t(a)}
                  large
                  variant={suggested ? 'primary' : 'outline'}
                  style={styles.flex}
                  disabled={saving}
                  onPress={() => void answer(a)}
                />
              );
            })}
          </Row>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'flex-start' },
  between: { justifyContent: 'space-between' },
  centerItems: { alignItems: 'center' },
  instruction: { fontSize: 22, lineHeight: 30 },
});
