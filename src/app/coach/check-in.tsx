import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { buildSession, intensityFor } from '@/coach/engine';
import { RED_FLAGS, SESSION_MINUTES, type BodyFeel, type CheckIn, type RedFlag } from '@/coach/types';
import { ChoiceChips, Field, MultiChips } from '@/components/form';
import { IntensityBadge } from '@/components/IntensityBadge';
import { AppText, Button, Card, Eyebrow, IconCircle, Screen, ScreenHeader } from '@/components/ui';
import {
  insertCoachSession,
  listCoachHistory,
  listFeedback,
  newCoachSessionId,
} from '@/db/coachRepository';
import { useT } from '@/i18n/useT';
import { toLocalDateKey } from '@/lib/dates';
import { useSettingsStore } from '@/state/settingsStore';

const BODY: readonly BodyFeel[] = ['tense', 'normal', 'energised'];
type Symptom = RedFlag | 'dizzy';

/** Daily check-in → safety gate → today's plan. */
export default function CheckInScreen() {
  const db = useSQLiteContext();
  const { t } = useT();
  const profile = useSettingsStore((s) => s.profile);

  const [voiceScore, setVoiceScore] = useState<CheckIn['voiceScore'] | null>(null);
  const [body, setBody] = useState<BodyFeel | null>(null);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [heavyUse, setHeavyUse] = useState<boolean | null>(null);
  const [minutes, setMinutes] = useState<number>(profile?.minutes ?? 10);
  const [busy, setBusy] = useState(false);

  if (!profile) return <Redirect href={{ pathname: '/coach/profile', params: { next: 'check-in' } }} />;

  const ready = voiceScore !== null && body !== null && heavyUse !== null;

  const onBuild = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const checkIn: CheckIn = {
        voiceScore,
        body,
        redFlags: symptoms.filter((s): s is RedFlag => s !== 'dizzy'),
        dizzy: symptoms.includes('dizzy'),
        heavyUseToday: heavyUse,
        minutes,
      };
      const now = new Date();
      const date = toLocalDateKey(now);
      const sessionId = newCoachSessionId(now);
      const [history, feedback] = await Promise.all([listCoachHistory(db), listFeedback(db)]);
      const result = buildSession({ profile, checkIn, history, feedback, date, sessionId });

      if (result.kind === 'stop') {
        // Keep a record that the session was stopped for safety (no exercises).
        await insertCoachSession(
          db,
          {
            session_id: sessionId,
            date,
            intensity: intensityFor(checkIn),
            total_minutes: 0,
            check_in_summary: '',
            blocks: [],
            feedback_questions: [],
            safety_note: result.message,
            next_session_hint: '',
          },
          checkIn,
          'stopped',
          now,
        );
        router.replace({ pathname: '/coach/stop', params: { reason: 'red_flag' } });
        return;
      }
      await insertCoachSession(db, result.plan, checkIn, 'in_progress', now);
      router.replace({ pathname: '/coach/plan', params: { id: sessionId } });
    } catch (e) {
      Alert.alert(t('somethingWrong'), e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  const checkInPreview: CheckIn | null = ready
    ? {
        voiceScore,
        body,
        redFlags: symptoms.filter((x): x is RedFlag => x !== 'dizzy'),
        dizzy: symptoms.includes('dizzy'),
        heavyUseToday: heavyUse,
        minutes,
      }
    : null;
  const hasRedFlag = symptoms.some((x) => x !== 'dizzy');

  return (
    <Screen
      scroll
      header={<ScreenHeader eyebrow={t('stepOf', { i: 1, n: 2 })} title={t('checkInTitle')} />}
      footer={
        <Button
          label={t('buildSession')}
          icon="arrow-forward"
          disabled={!ready}
          loading={busy}
          onPress={() => void onBuild()}
        />
      }
    >
      <Field label={t('qVoice')} hint={t('qVoiceScale')}>
        <ChoiceChips
          grid
          options={([1, 2, 3, 4, 5] as const).map((n) => ({ value: n, label: String(n) }))}
          value={voiceScore}
          onChange={setVoiceScore}
          accessibilityLabel={t('qVoice')}
        />
      </Field>

      <Field label={t('qBody')}>
        <ChoiceChips
          options={BODY.map((b) => ({ value: b, label: t(`body_${b}` as const) }))}
          value={body}
          onChange={setBody}
          accessibilityLabel={t('qBody')}
        />
      </Field>

      <Field label={t('qFlags')}>
        <MultiChips
          options={[
            ...RED_FLAGS.map((f) => ({ value: f as Symptom, label: t(`rf_${f}` as const) })),
            { value: 'dizzy' as Symptom, label: t('rf_dizzy') },
          ]}
          values={symptoms}
          onChange={setSymptoms}
        />
      </Field>

      <Field label={t('qHeavyUse')}>
        <ChoiceChips
          grid
          options={[
            { value: 'yes', label: t('yes') },
            { value: 'no', label: t('no') },
          ]}
          value={heavyUse === null ? null : heavyUse ? 'yes' : 'no'}
          onChange={(v) => setHeavyUse(v === 'yes')}
          accessibilityLabel={t('qHeavyUse')}
        />
      </Field>

      <Field label={t('qMinutes')}>
        <ChoiceChips
          grid
          options={SESSION_MINUTES.map((m) => ({ value: m as number, label: t('minutesShort', { n: m }) }))}
          value={minutes}
          onChange={setMinutes}
          accessibilityLabel={t('qMinutes')}
        />
      </Field>

      {hasRedFlag ? (
        <Card tone="danger" style={styles.preview}>
          <IconCircle name="health-and-safety" />
          <View style={styles.flex} accessibilityLiveRegion="polite">
            <Eyebrow>{t('vocalCare')}</Eyebrow>
            <AppText variant="bodyStrong">{t('stopTitle')}</AppText>
          </View>
        </Card>
      ) : checkInPreview ? (
        <Card style={styles.preview}>
          <View style={styles.flex} accessibilityLiveRegion="polite">
            <Eyebrow>{t('intensity')}</Eyebrow>
            <AppText variant="caption">{t('minutesShort', { n: minutes })}</AppText>
          </View>
          <IntensityBadge intensity={intensityFor(checkInPreview)} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
