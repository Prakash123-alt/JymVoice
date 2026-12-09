import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { recordingUri } from '@/audio/recordingStore';
import type { SpeechAnalysis } from '@/audio-metrics/speech';
import { RecordingPlayer } from '@/components/RecordingPlayer';
import { ComparisonCard, TipsCard } from '@/components/SpeechResults';
import { AppText, Button, Card, Eyebrow, LoadingScreen, Screen, ScreenHeader } from '@/components/ui';
import { getMetrics, getSession, listRecordingsForSession } from '@/db/repositories';
import type { Recording, Session } from '@/db/types';
import { useT } from '@/i18n/useT';
import { metricsToAnalysis } from '@/services/recordings';

type Loaded = {
  session: Session;
  baseline: Recording | null;
  proof: Recording | null;
  before: SpeechAnalysis | null;
  after: SpeechAnalysis | null;
};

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
      const baseline = recs.find((r) => r.kind === 'baseline') ?? null;
      const proof = recs.findLast((r) => r.kind === 'proof') ?? null;
      const [beforeRows, afterRows] = await Promise.all([
        baseline ? getMetrics(db, baseline.id) : Promise.resolve([]),
        proof ? getMetrics(db, proof.id) : Promise.resolve([]),
      ]);
      if (!active) return;
      setData({
        session,
        baseline,
        proof,
        before: metricsToAnalysis(beforeRows),
        after: metricsToAnalysis(afterRows),
      });
    })();
    return () => {
      active = false;
    };
  }, [db, sessionId]);

  const header = <ScreenHeader eyebrow={t('practiceFeedback')} title={t('beforeAfter')} />;
  if (data === null) return <LoadingScreen />;
  if (data === 'missing') {
    return (
      <Screen header={header} footer={<Button label={t('home')} icon="home" onPress={() => router.dismissTo('/')} />}>
        <Card>
          <AppText>{t('noLongerExists')}</AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll header={header} footer={<Button label={t('done')} icon="check" onPress={() => router.dismissTo('/')} />}>
      <Card tone="highlight" padding="lg">
        <Eyebrow>{t('resultsTitle')}</Eyebrow>
        <AppText variant="heading">{t('listenBoth')}</AppText>
        <AppText variant="caption" color="textMuted">
          {t('practiceFeedback')}
        </AppText>
      </Card>

      <Card>
        <Eyebrow>{t('before')}</Eyebrow>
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
      </Card>
      <Card tone="scene">
        <Eyebrow>{t('after')}</Eyebrow>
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

      {data.before && data.after ? (
        <>
          <ComparisonCard before={data.before} after={data.after} />
          <TipsCard analysis={data.after} />
        </>
      ) : (
        <Card tone="alt">
          <AppText variant="caption" color="textMuted">
            {t('compareOldTake')}
          </AppText>
        </Card>
      )}
    </Screen>
  );
}
