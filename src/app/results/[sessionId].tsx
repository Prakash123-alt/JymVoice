import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { recordingUri } from '@/audio/recordingStore';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { getSession, listRecordingsForSession } from '@/db/repositories';
import type { Recording, Session } from '@/db/types';
import { useT } from '@/i18n/useT';

type Loaded = { session: Session; baseline: Recording | null; proof: Recording | null };

export default function Results() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const db = useSQLiteContext();
  const [data, setData] = useState<Loaded | null | 'missing'>(null);
  const { t } = useT();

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
        <AppText>{t('noLongerExists')}</AppText>
        <Button label={t('home')} onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <AppText variant="title" accessibilityRole="header">
        {t('beforeAfter')}
      </AppText>
      <AppText color="textMuted">{t('listenBoth')}</AppText>

      <Card>
        {data.baseline ? (
          <RecordingPlayer
            id="before"
            uri={recordingUri(data.baseline.fileName)}
            label={t('before')}
            durationMs={data.baseline.durationMs}
          />
        ) : (
          <AppText color="textMuted">{t('noBaseline')}</AppText>
        )}
        {data.proof ? (
          <RecordingPlayer
            id="after"
            uri={recordingUri(data.proof.fileName)}
            label={t('after')}
            durationMs={data.proof.durationMs}
          />
        ) : (
          <AppText color="textMuted">{t('noAfter')}</AppText>
        )}
      </Card>

      <AppText variant="caption" color="textMuted">
        {t('resultsMeasureNote')}
      </AppText>

      <Button label={t('done')} onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
