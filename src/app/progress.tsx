import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { recordingUri } from '@/audio/recordingStore';
import { computeProgress, sessionsToLevelUp, type ExerciseProgress } from '@/coach/engine';
import { EXERCISES } from '@/coach/library';
import type { ExerciseId } from '@/coach/types';
import { BarChart } from '@/components/BarChart';
import { IntensityBadge } from '@/components/IntensityBadge';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { TabBar } from '@/components/TabBar';
import {
  AppText,
  Badge,
  Card,
  ListRow,
  LoadingScreen,
  NumberDot,
  Row,
  Screen,
  ScreenHeader,
  StatTile,
} from '@/components/ui';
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
import { useTheme } from '@/theme/useTheme';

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
  const theme = useTheme();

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

  if (!data) return <LoadingScreen />;

  const completed = data.sessions.filter((s) => s.status === 'completed');
  const shortDate = (key: string) => key.slice(8, 10) + '/' + key.slice(5, 7);
  const totalMinutes = Math.round(data.minutes.reduce((a, b) => a + b, 0));
  const activeDays = data.minutes.filter((m) => m > 0).length;
  const firstEven = data.evenness[0];
  const lastEven = data.evenness[data.evenness.length - 1];
  const evenDelta = firstEven !== undefined && lastEven !== undefined ? lastEven - firstEven : 0;
  const paces = [...data.talks].reverse().map((c) => c.analysis.wpm ?? 0);

  return (
    <Screen
      scroll
      header={<ScreenHeader eyebrow={t('practiceFeedback')} title={t('progress')} />}
      footer={<TabBar current="progress" />}
    >
      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <Row style={styles.between}>
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityRole="header">
              {t('last14')}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {t('avgPerDay', { n: activeDays ? Math.round(totalMinutes / activeDays) : 0 })}
            </AppText>
          </View>
          <Badge label={t('minutesShort', { n: totalMinutes })} tone="highlight" />
        </Row>
        <BarChart
          values={data.minutes}
          height={120}
          startLabel={shortDate(data.days[0] ?? '')}
          endLabel={t('today')}
          accessibilityLabel={`${t('last14')}: ${data.minutes.join(', ')}`}
        />
      </Card>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <Row style={styles.between}>
          <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
            {t('evennessTrend')}
          </AppText>
          {data.evenness.length > 1 ? (
            <Badge
              label={`${evenDelta >= 0 ? '+' : ''}${evenDelta}`}
              tone="highlight"
              icon={evenDelta >= 0 ? 'trending-up' : 'trending-down'}
            />
          ) : null}
        </Row>
        {data.evenness.length === 0 ? (
          <AppText color="textMuted">{t('noMeasurements')}</AppText>
        ) : (
          <>
            <Card tone="alt">
              <BarChart
                values={data.evenness}
                max={100}
                height={64}
                accessibilityLabel={`${t('evennessTrend')}: ${data.evenness.join(', ')}`}
              />
            </Card>
            <Row gap="sm" style={styles.stretch}>
              <StatTile tone="alt" label={t('firstCheck')} value={String(firstEven ?? 0)} caption={`${t('evenness')} /100`} />
              <StatTile tone="scene" label={t('latest')} value={String(lastEven ?? 0)} caption={`${t('evenness')} /100`} />
            </Row>
          </>
        )}
      </Card>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <AppText variant="heading" accessibilityRole="header">
          {t('wpmTrend')}
        </AppText>
        {data.talks.length === 0 ? (
          <AppText color="textMuted">{t('talkNone')}</AppText>
        ) : (
          <>
            <BarChart values={paces} height={64} accessibilityLabel={`${t('wpmTrend')}: ${paces.join(', ')}`} />
            {data.talks.slice(0, 5).map((c) => {
              const minutes = Math.max(c.analysis.speakingSeconds / 60, 0.25);
              const perMin = ((c.analysis.fillerCount ?? 0) / minutes).toFixed(1);
              return (
                <ListRow
                  key={c.id}
                  icon="record-voice-over"
                  title={c.analysis.wpm !== null ? t('m_wpm_unit', { v: c.analysis.wpm }) : '—'}
                  subtitle={`${dateLabel(c.createdAt)} · ${t('fillersPerMin', { n: perMin })}`}
                />
              );
            })}
          </>
        )}
      </Card>

      <Card padding="lg">
        <AppText variant="heading" accessibilityRole="header">
          {t('levelsTitle')}
        </AppText>
        {data.levels.length === 0 ? <AppText color="textMuted">{t('noCoachSessions')}</AppText> : null}
        {data.levels.map(([id, p]) => (
          <ListRow
            key={id}
            leading={<NumberDot n={p.level + 1} tone="highlight" />}
            title={pick(EXERCISES[id].name, lang)}
            subtitle={`${t('levelN', { n: p.level + 1 })} · ${t('streakToNext', { s: p.easyStreak, total: sessionsToLevelUp(id) })}`}
          />
        ))}
      </Card>

      {data.coach.length > 0 ? (
        <Card padding="lg">
          <AppText variant="heading" accessibilityRole="header">
            {t('coachHistory')} ({data.coach.length})
          </AppText>
          {data.coach.map((s) => (
            <ListRow
              key={s.id}
              icon={s.status === 'completed' ? 'check' : s.status === 'stopped' ? 'health-and-safety' : 'schedule'}
              iconTone={s.status === 'completed' ? 'highlight' : 'surface'}
              title={`${dateLabel(s.startedAt)} · ${t('minutesShort', { n: s.plan.total_minutes })}`}
              subtitle={t(`status_${s.status}` as const)}
              trailing={<IntensityBadge intensity={s.intensity} />}
            />
          ))}
        </Card>
      ) : null}

      <Card padding="lg">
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

      {completed.length > 0 ? (
        <Card padding="lg">
          <AppText variant="heading" accessibilityRole="header">
            {t('completedRecordings', { n: completed.length })}
          </AppText>
          {completed.map((s) => (
            <ListRow
              key={s.id}
              icon="mic"
              title={dateLabel(s.startedAt)}
              subtitle={s.mode === 'quick' ? t('modeQuick') : t('modeDaily')}
              accessibilityLabel={t('openResults', { date: dateLabel(s.startedAt) })}
              onPress={() => router.push({ pathname: '/results/[sessionId]', params: { sessionId: String(s.id) } })}
            />
          ))}
        </Card>
      ) : null}

      <AppText variant="caption" color="textMuted" center>
        {t('onbPrivacy')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { justifyContent: 'space-between' },
  stretch: { alignItems: 'stretch' },
});
