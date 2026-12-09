import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Share } from 'react-native';

import type { PlanEquipment, SessionPlan } from '@/coach/types';
import { IntensityBadge } from '@/components/IntensityBadge';
import {
  AppText,
  Button,
  Card,
  Icon,
  ListRow,
  LoadingScreen,
  NumberDot,
  Row,
  Screen,
  ScreenHeader,
} from '@/components/ui';
import { getCoachSession } from '@/db/coachRepository';
import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';

/** Today's plan, block by block, before the live session starts. */
export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { t } = useT();
  const theme = useTheme();
  const [plan, setPlan] = useState<SessionPlan | null>(null);

  useEffect(() => {
    void getCoachSession(db, id).then((s) => setPlan(s?.plan ?? null));
  }, [db, id]);

  if (!plan) return <LoadingScreen />;

  const exercises = plan.blocks.flatMap((b) => b.exercises.map((e) => ({ block: b.block, e })));
  const equipment = [...new Set(exercises.flatMap(({ e }) => e.equipment))].filter(
    (e): e is Exclude<PlanEquipment, 'none'> => e !== 'none',
  );
  const totalSeconds = exercises.reduce((sum, { e }) => sum + e.duration_seconds, 0);

  return (
    <Screen
      scroll
      header={<ScreenHeader eyebrow={t('stepOf', { i: 2, n: 2 })} title={t('planTitle')} />}
      footer={
        <>
          <Button
            label={t('startSession')}
            icon="play-arrow"
            onPress={() => router.replace({ pathname: '/coach/session', params: { id } })}
          />
          <Button
            label={t('sharePlan')}
            variant="ghost"
            icon="share"
            onPress={() => void Share.share({ message: JSON.stringify(plan, null, 2) })}
          />
        </>
      }
    >
      <Card tone="scene" padding="lg">
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <IntensityBadge intensity={plan.intensity} suffix={t('minutesShort', { n: plan.total_minutes })} />
          <AppText variant="caption" color="textMuted">
            {t('exercisesCount', { n: exercises.length })}
          </AppText>
        </Row>
        <AppText variant="title" accessibilityRole="header">
          {plan.blocks.map((b) => t(`block_${b.block}` as const)).join(' → ')}
        </AppText>
        <AppText color="textMuted">{plan.check_in_summary}</AppText>
        {equipment.length > 0 ? (
          <Row gap="xs">
            <Icon name="inventory-2" size={18} color="textMuted" />
            <AppText variant="caption" color="textMuted" style={{ flex: 1 }}>
              {t('needs', { items: equipment.map((e) => t(`eq_${e}` as const)).join(', ') })}
            </AppText>
          </Row>
        ) : null}
      </Card>

      <Card padding="md">
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: theme.spacing.xs, paddingBottom: theme.spacing.xs }}>
          <AppText variant="heading">{t('sessionSequence')}</AppText>
          <AppText variant="caption" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
            {t('totalMin', { n: Math.round(totalSeconds / 60) })}
          </AppText>
        </Row>
        {exercises.map(({ block, e }, i) => (
          <ListRow
            key={e.id}
            leading={<NumberDot n={i + 1} tone={i === 0 ? 'highlight' : 'surface'} />}
            title={e.name}
            subtitle={`${t(`block_${block}` as const)} · ${e.why}`}
            trailing={
              <AppText variant="caption" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
                {formatClock(e.duration_seconds * 1000)}
              </AppText>
            }
          />
        ))}
      </Card>

      <Card tone="alt">
        <Row gap="sm">
          <Icon name="health-and-safety" />
          <AppText variant="bodyStrong">{t('safety')}</AppText>
        </Row>
        <AppText variant="caption" color="textMuted">
          {plan.safety_note}
        </AppText>
      </Card>
    </Screen>
  );
}
