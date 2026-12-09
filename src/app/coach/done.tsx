import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import type { SessionPlan } from '@/coach/types';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { getCoachSession } from '@/db/coachRepository';
import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';

export default function DoneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { t } = useT();
  const name = useSettingsStore((s) => s.profile?.name ?? '');
  const [plan, setPlan] = useState<SessionPlan | null>(null);

  useEffect(() => {
    void getCoachSession(db, id).then((s) => setPlan(s?.plan ?? null));
  }, [db, id]);

  return (
    <>
      <Stack.Screen options={{ title: t('doneTitle'), headerBackVisible: false }} />
      <Screen scroll edges={['bottom']}>
        <AppText variant="display" accessibilityRole="header">
          {name ? t('wellDone', { name }) : t('wellDoneAnon')}
        </AppText>
        {plan ? (
          <>
            <Card>
              <AppText variant="heading">{t('nextTime')}</AppText>
              <AppText>{plan.next_session_hint}</AppText>
            </Card>
            <Card>
              <AppText variant="heading">{t('remember')}</AppText>
              <AppText color="textMuted">{plan.safety_note}</AppText>
            </Card>
          </>
        ) : null}
        <Button label={t('backHome')} onPress={() => router.dismissTo('/')} />
      </Screen>
    </>
  );
}
