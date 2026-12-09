import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

import { recordingUri } from '@/audio/recordingStore';
import { computeProgress, SESSIONS_TO_LEVEL_UP, type ExerciseProgress } from '@/coach/engine';
import { EXERCISES } from '@/coach/library';
import { INTENSITY_LABEL } from '@/coach/messages';
import type { ExerciseId } from '@/coach/types';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { AppText, Card, Screen } from '@/components/ui';
import { listCoachSessions, listFeedback, type CoachSession } from '@/db/coachRepository';
import { getFirstBaseline, listRecordings, listSessions } from '@/db/repositories';
import type { Recording, Session } from '@/db/types';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';
import { MIN_TOUCH } from '@/theme/tokens';

type Loaded = {
  first: Recording | null;
  latest: Recording | null;
  sessions: Session[];
  coach: CoachSession[];
  levels: [ExerciseId, ExerciseProgress][];
};

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function Progress() {
  const db = useSQLiteContext();
  const [data, setData] = useState<Loaded | null>(null);
  const { t, lang } = useT();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        const [first, latestProofs, sessions, coach, feedback] = await Promise.all([
          getFirstBaseline(db),
          listRecordings(db, 'proof', 1),
          listSessions(db, 60),
          listCoachSessions(db, 30),
          listFeedback(db),
        ]);
        const levels = [...computeProgress(feedback)].sort(([a], [b]) =>
          Object.keys(EXERCISES).indexOf(a) - Object.keys(EXERCISES).indexOf(b),
        );
        if (active) setData({ first, latest: latestProofs[0] ?? null, sessions, coach, levels });
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!data) return <Screen edges={['bottom']}>{null}</Screen>;

  const completed = data.sessions.filter((s) => s.status === 'completed');

  return (
    <Screen scroll edges={['bottom']}>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('levelsTitle')}
        </AppText>
        {data.levels.length === 0 ? <AppText color="textMuted">{t('noCoachSessions')}</AppText> : null}
        {data.levels.map(([id, p]) => (
          <AppText key={id}>
            {pick(EXERCISES[id].name, lang)} · {t('levelN', { n: p.level + 1 })} ·{' '}
            <AppText color="textMuted">{t('streakToNext', { s: p.easyStreak, total: SESSIONS_TO_LEVEL_UP })}</AppText>
          </AppText>
        ))}
      </Card>

      <AppText variant="heading" accessibilityRole="header">
        {t('coachHistory')} ({data.coach.length})
      </AppText>
      {data.coach.map((s) => (
        <Card key={s.id}>
          <AppText>
            {dateLabel(s.startedAt)} · {pick(INTENSITY_LABEL[s.intensity], lang)} ·{' '}
            {t('minutesShort', { n: s.plan.total_minutes })}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t(`status_${s.status}` as const)}
          </AppText>
        </Card>
      ))}

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Day 1 vs latest
        </AppText>
        {data.first ? (
          <RecordingPlayer
            id="day1"
            uri={recordingUri(data.first.fileName)}
            label={`Day 1 · ${dateLabel(data.first.createdAt)}`}
            durationMs={data.first.durationMs}
          />
        ) : (
          <AppText color="textMuted">Finish your first warm-up to see this.</AppText>
        )}
        {data.latest && (
          <RecordingPlayer
            id="latest"
            uri={recordingUri(data.latest.fileName)}
            label={`Latest · ${dateLabel(data.latest.createdAt)}`}
            durationMs={data.latest.durationMs}
          />
        )}
      </Card>

      <AppText variant="caption" color="textMuted">
        30-day metric trends arrive in Phase 5.
      </AppText>

      <AppText variant="heading" accessibilityRole="header">
        Completed sessions ({completed.length})
      </AppText>
      {completed.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={`Open results from ${dateLabel(s.startedAt)}`}
          style={{ minHeight: MIN_TOUCH }}
          onPress={() => router.push({ pathname: '/results/[sessionId]', params: { sessionId: String(s.id) } })}
        >
          <Card>
            <AppText>
              {dateLabel(s.startedAt)} · {s.mode === 'quick' ? 'Quick' : 'Daily'}
            </AppText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
