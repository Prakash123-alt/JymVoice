import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import type { FeedbackAnswer, SessionPlan } from '@/coach/types';
import { IntensityBadge } from '@/components/IntensityBadge';
import { AppText, Button, Card, Icon, IconCircle, ListRow, Row, Screen, ScreenHeader, StatTile } from '@/components/ui';
import { getCoachSession, listFeedbackForSession } from '@/db/coachRepository';
import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';

export default function DoneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { t } = useT();
  const name = useSettingsStore((s) => s.profile?.name ?? '');
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [answers, setAnswers] = useState<FeedbackAnswer[]>([]);

  useEffect(() => {
    void getCoachSession(db, id).then((s) => setPlan(s?.plan ?? null));
    void listFeedbackForSession(db, id).then((m) => setAnswers([...m.values()]));
  }, [db, id]);

  const home = () => router.dismissTo('/');
  const total = plan?.blocks.reduce((n, b) => n + b.exercises.length, 0) ?? 0;
  const count = (a: FeedbackAnswer) => answers.filter((x) => x === a).length;

  return (
    <Screen
      scroll
      header={<ScreenHeader title={t('doneTitle')} back={null} large />}
      footer={<Button label={t('backHome')} icon="home" onPress={home} />}
    >
      <Card tone="highlight" padding="lg">
        <Row style={{ justifyContent: 'space-between' }}>
          <IconCircle name="emoji-events" size={44} />
          {plan ? <IntensityBadge intensity={plan.intensity} /> : null}
        </Row>
        <AppText variant="title" accessibilityRole="header">
          {name ? t('wellDone', { name }) : t('wellDoneAnon')}
        </AppText>
      </Card>

      {plan ? (
        <>
          <Row gap="sm" style={{ alignItems: 'stretch' }}>
            <StatTile tone="scene" label={t('exercisesDone')} value={`${answers.length} / ${total}`} />
            <StatTile label={t('minutesLabel')} value={String(plan.total_minutes)} />
          </Row>

          {answers.length > 0 ? (
            <Card>
              <AppText variant="bodyStrong">{t('answers')}</AppText>
              <Row gap="md" style={{ flexWrap: 'wrap' }}>
                {(['yes', 'mostly', 'no'] as const).map((a) => (
                  <Row key={a} gap="xs">
                    <Icon name={a === 'yes' ? 'check-circle' : a === 'mostly' ? 'adjust' : 'cancel'} color={a === 'yes' ? 'success' : a === 'mostly' ? 'secondary' : 'textMuted'} />
                    <AppText>
                      {t(a)}: {count(a)}
                    </AppText>
                  </Row>
                ))}
              </Row>
            </Card>
          ) : null}

          <Card>
            <ListRow icon="lightbulb-outline" iconTone="highlight" title={t('nextTime')} subtitle={plan.next_session_hint} />
            <ListRow icon="health-and-safety" title={t('remember')} subtitle={plan.safety_note} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
