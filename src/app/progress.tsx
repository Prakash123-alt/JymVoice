import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

import { recordingUri } from '@/audio/recordingStore';
import { computeProgress, sessionsToLevelUp, type ExerciseProgress } from '@/coach/engine';
import { EXERCISES } from '@/coach/library';
import { INTENSITY_LABEL } from '@/coach/messages';
import type { ExerciseId } from '@/coach/types';
import { BarChart } from '@/components/BarChart';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { AppText, Card, Screen } from '@/components/ui';
import {
  listCoachMinutes,
  listCoachSessions,
  listFeedback,
  listMeasurements,
  type CoachSession,
} from '@/db/coachRepository';
import { getFirstBaseline, listRecordings, listSessions } from '@/db/repositories';
import { listTalkChecks, type TalkCheck } from '@/db/talkRepository';
import type { Recording, Session } from '@/db/types';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';
import { toLocalDateKey } from '@/lib/dates';
import { lastNDays, minutesByDay } from '@/lib/streaks';
import { MIN_TOUCH } from '@/theme/tokens';

type Loaded = {
  first: Recording | null;
  latest: Recording | null;
  sessions: Session[];
  coach: CoachSession[];
  levels: [ExerciseId, ExerciseProgress][];
  days: string[];
  minutes: number[];
  evenness: number[];
  talks: TalkCheck[];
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
        const [first, latestProofs, sessions, coach, feedback, coachMinutes, hiss, talks] = await Promise.all([
          getFirstBaseline(db),
          listRecordings(db, 'proof', 1),
          listSessions(db, 60),
          listCoachSessions(db, 30),
          listFeedback(db),
          listCoachMinutes(db),
          listMeasurements(db, 'BR2', 14),
          listTalkChecks(db, 14),
        ]);
        const days = lastNDays(toLocalDateKey(new Date()), 14);
        const minutes = minutesByDay(coachMinutes, days);
        const evenness = hiss.map((m) => m.summary.evenness);
        const levels = [...computeProgress(feedback)].sort(([a], [b]) =>
          Object.keys(EXERCISES).indexOf(a) - Object.keys(EXERCISES).indexOf(b),
        );
        if (active) setData({
            first,
            latest: latestProofs[0] ?? null,
            sessions,
            coach,
            levels,
            days,
            minutes,
            evenness,
            talks,
          });
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!data) return <Screen edges={['bottom']}>{null}</Screen>;

  const completed = data.sessions.filter((s) => s.status === 'completed');

  const shortDate = (key: string) => key.slice(8, 10) + '/' + key.slice(5, 7);

  return (
    <Screen scroll edges={['bottom']}>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('last14')}
        </AppText>
        <BarChart
          values={data.minutes}
          startLabel={shortDate(data.days[0] ?? '')}
          endLabel={shortDate(data.days[data.days.length - 1] ?? '')}
          accessibilityLabel={`${t('last14')}: ${data.minutes.join(', ')}`}
        />
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('evennessTrend')}
        </AppText>
        {data.evenness.length === 0 ? (
          <AppText color="textMuted">{t('noMeasurements')}</AppText>
        ) : (
          <>
            <BarChart
              values={data.evenness}
              max={100}
              accessibilityLabel={`${t('evennessTrend')}: ${data.evenness.join(', ')}`}
            />
            <AppText color="textMuted">
              {t('lastMeasured', { value: `${data.evenness[data.evenness.length - 1] ?? 0}/100` })}
            </AppText>
          </>
        )}
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('wpmTrend')}
        </AppText>
        {data.talks.length === 0 ? (
          <AppText color="textMuted">{t('talkNone')}</AppText>
        ) : (
          <>
            <BarChart
              values={[...data.talks].reverse().map((c) => c.analysis.wpm ?? 0)}
              accessibilityLabel={`${t('wpmTrend')}: ${[...data.talks]
                .reverse()
                .map((c) => c.analysis.wpm ?? 0)
                .join(', ')}`}
            />
            {data.talks.slice(0, 5).map((c) => {
              const minutes = Math.max(c.analysis.speakingSeconds / 60, 0.25);
              return (
                <AppText key={c.id}>
                  {dateLabel(c.createdAt)} ·{' '}
                  <AppText color="textMuted">
                    {c.analysis.wpm !== null ? t('m_wpm_unit', { v: c.analysis.wpm }) : '—'} ·{' '}
                    {t('fillersPerMin', { n: ((c.analysis.fillerCount ?? 0) / minutes).toFixed(1) })}
                  </AppText>
                </AppText>
              );
            })}
          </>
        )}
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('levelsTitle')}
        </AppText>
        {data.levels.length === 0 ? <AppText color="textMuted">{t('noCoachSessions')}</AppText> : null}
        {data.levels.map(([id, p]) => (
          <AppText key={id}>
            {pick(EXERCISES[id].name, lang)} · {t('levelN', { n: p.level + 1 })} ·{' '}
            <AppText color="textMuted">{t('streakToNext', { s: p.easyStreak, total: sessionsToLevelUp(id) })}</AppText>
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
          {t('day1VsLatest')}
        </AppText>
        {data.first ? (
          <RecordingPlayer
            id="day1"
            uri={recordingUri(data.first.fileName)}
            label={t('day1Label', { date: dateLabel(data.first.createdAt) })}
            durationMs={data.first.durationMs}
          />
        ) : (
          <AppText color="textMuted">{t('finishFirst')}</AppText>
        )}
        {data.latest && (
          <RecordingPlayer
            id="latest"
            uri={recordingUri(data.latest.fileName)}
            label={t('latestLabel', { date: dateLabel(data.latest.createdAt) })}
            durationMs={data.latest.durationMs}
          />
        )}
      </Card>

      <AppText variant="heading" accessibilityRole="header">
        {t('completedRecordings', { n: completed.length })}
      </AppText>
      {completed.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={t('openResults', { date: dateLabel(s.startedAt) })}
          style={{ minHeight: MIN_TOUCH }}
          onPress={() => router.push({ pathname: '/results/[sessionId]', params: { sessionId: String(s.id) } })}
        >
          <Card>
            <AppText>
              {dateLabel(s.startedAt)} · {s.mode === 'quick' ? t('modeQuick') : t('modeDaily')}
            </AppText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
