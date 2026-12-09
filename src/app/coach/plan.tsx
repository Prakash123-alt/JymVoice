import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, View } from 'react-native';

import { INTENSITY_LABEL } from '@/coach/messages';
import type { PlanEquipment, SessionPlan } from '@/coach/types';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { getCoachSession } from '@/db/coachRepository';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useTheme } from '@/theme/useTheme';

/** Today's plan, block by block, before the live session starts. */
export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { t, lang } = useT();
  const theme = useTheme();
  const [plan, setPlan] = useState<SessionPlan | null>(null);

  useEffect(() => {
    void getCoachSession(db, id).then((s) => setPlan(s?.plan ?? null));
  }, [db, id]);

  if (!plan) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const exercises = plan.blocks.flatMap((b) => b.exercises);
  const equipment = [...new Set(exercises.flatMap((e) => e.equipment))].filter(
    (e): e is Exclude<PlanEquipment, 'none'> => e !== 'none',
  );

  return (
    <>
      <Stack.Screen options={{ title: t('planTitle') }} />
      <Screen scroll edges={['bottom']}>
        <Card>
          <AppText variant="caption" color="textMuted">
            {t('intensity')}
          </AppText>
          <AppText variant="title">{pick(INTENSITY_LABEL[plan.intensity], lang)}</AppText>
          <AppText color="textMuted">
            {t('minutesShort', { n: plan.total_minutes })} · {t('exercisesCount', { n: exercises.length })}
          </AppText>
          <AppText>{plan.check_in_summary}</AppText>
          {equipment.length > 0 ? (
            <AppText color="textMuted">{t('needs', { items: equipment.map((e) => t(`eq_${e}` as const)).join(', ') })}</AppText>
          ) : null}
        </Card>

        {plan.blocks.map((b) => (
          <View key={b.block} style={{ gap: theme.spacing.sm }}>
            <AppText variant="caption" color="textMuted">
              {t(`block_${b.block}` as const).toUpperCase()}
            </AppText>
            {b.exercises.map((e) => (
              <Card key={e.id}>
                <AppText variant="heading">
                  {e.name} · {t('minutesShort', { n: Math.round((e.duration_seconds / 60) * 10) / 10 })}
                </AppText>
                <AppText color="textMuted">{e.why}</AppText>
              </Card>
            ))}
          </View>
        ))}

        <Card>
          <AppText variant="heading">{t('safety')}</AppText>
          <AppText color="textMuted">{plan.safety_note}</AppText>
        </Card>

        <Button label={t('startSession')} onPress={() => router.replace({ pathname: '/coach/session', params: { id } })} />
        <Button
          label={t('sharePlan')}
          variant="ghost"
          onPress={() => void Share.share({ message: JSON.stringify(plan, null, 2) })}
        />
      </Screen>
    </>
  );
}
