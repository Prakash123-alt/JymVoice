import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

import { recordingUri } from '@/audio/recordingStore';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { AppText, Card, Screen } from '@/components/ui';
import { getFirstBaseline, listRecordings, listSessions } from '@/db/repositories';
import type { Recording, Session } from '@/db/types';
import { MIN_TOUCH } from '@/theme/tokens';

type Loaded = { first: Recording | null; latest: Recording | null; sessions: Session[] };

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function Progress() {
  const db = useSQLiteContext();
  const [data, setData] = useState<Loaded | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        const [first, latestProofs, sessions] = await Promise.all([
          getFirstBaseline(db),
          listRecordings(db, 'proof', 1),
          listSessions(db, 60),
        ]);
        if (active) setData({ first, latest: latestProofs[0] ?? null, sessions });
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
