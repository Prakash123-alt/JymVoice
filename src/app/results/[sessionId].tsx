import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { recordingUri } from '@/audio/recordingStore';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { getSession, listRecordingsForSession } from '@/db/repositories';
import type { Recording, Session } from '@/db/types';

type Loaded = { session: Session; baseline: Recording | null; proof: Recording | null };

export default function Results() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const db = useSQLiteContext();
  const [data, setData] = useState<Loaded | null | 'missing'>(null);

  useEffect(() => {
    const id = Number(sessionId);
    let active = true;
    void (async () => {
      const session = Number.isInteger(id) ? await getSession(db, id) : null;
      if (!active) return;
      if (!session) {
        setData('missing');
        return;
      }
      const recs = await listRecordingsForSession(db, id);
      if (!active) return;
      setData({
        session,
        baseline: recs.find((r) => r.kind === 'baseline') ?? null,
        proof: recs.findLast((r) => r.kind === 'proof') ?? null,
      });
    })();
    return () => {
      active = false;
    };
  }, [db, sessionId]);

  if (data === null) return <Screen edges={['bottom']}>{null}</Screen>;
  if (data === 'missing') {
    return (
      <Screen edges={['bottom']}>
        <AppText>This session no longer exists.</AppText>
        <Button label="Home" onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <AppText variant="title" accessibilityRole="header">
        Before &amp; after
      </AppText>
      <AppText color="textMuted">Listen to both. Notice pace, clarity and how you end the sentence.</AppText>

      <Card>
        {data.baseline ? (
          <RecordingPlayer
            id="before"
            uri={recordingUri(data.baseline.fileName)}
            label="Before"
            durationMs={data.baseline.durationMs}
          />
        ) : (
          <AppText color="textMuted">No baseline recording.</AppText>
        )}
        {data.proof ? (
          <RecordingPlayer
            id="after"
            uri={recordingUri(data.proof.fileName)}
            label="After"
            durationMs={data.proof.durationMs}
          />
        ) : (
          <AppText color="textMuted">No after recording.</AppText>
        )}
      </Card>

      <AppText variant="caption" color="textMuted">
        Measured changes (pace, volume, pitch steadiness) appear here from Phase 2.
      </AppText>

      <Button label="Done" onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
