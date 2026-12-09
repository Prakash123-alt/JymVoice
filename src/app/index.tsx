import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { listCoachCompletedDates } from '@/db/coachRepository';
import { listCompletedDates } from '@/db/repositories';
import { listTalkDates } from '@/db/talkRepository';
import type { WorkoutMode } from '@/db/types';
import { useT } from '@/i18n/useT';
import { toLocalDateKey } from '@/lib/dates';
import { bestStreak, currentStreak } from '@/lib/streaks';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

export default function Home() {
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const profile = useSettingsStore((s) => s.profile);
  const db = useSQLiteContext();
  const theme = useTheme();
  const { t } = useT();
  const [practisedDates, setPractisedDates] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([listCompletedDates(db), listCoachCompletedDates(db), listTalkDates(db)]).then(([a, b, c]) => {
        if (active) setPractisedDates([...new Set([...a, ...b, ...c])].sort().reverse());
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!onboardingDone) return <Redirect href="/onboarding" />;

  const today = toLocalDateKey(new Date());
  const doneToday = practisedDates[0] === today;
  const streakNow = currentStreak(practisedDates, today);
  const streakBest = bestStreak(practisedDates);
  const startRecording = (mode: WorkoutMode) => router.push({ pathname: '/workout', params: { mode } });
  const startCoach = () =>
    profile
      ? router.push('/coach/check-in')
      : router.push({ pathname: '/coach/profile', params: { next: 'check-in' } });

  return (
    <Screen scroll edges={['bottom']}>
      {profile?.name ? (
        <AppText variant="caption" color="textMuted">
          {t('greeting', { name: profile.name })}
        </AppText>
      ) : null}
      <AppText variant="title" accessibilityRole="header">
        {doneToday ? t('doneToday') : t('homeTitle')}
      </AppText>

      <Card>
        <AppText variant="heading">{t('coachCardTitle')}</AppText>
        <AppText color="textMuted">{t('coachCardBody')}</AppText>
        <Button label={profile ? t('checkInStart') : t('setUpCoach')} onPress={startCoach} />
      </Card>

      <Card>
        <AppText variant="heading">{t('recordCardTitle')}</AppText>
        <AppText color="textMuted">{t('recordCardBody')}</AppText>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <Button label={t('start')} variant="secondary" style={{ flex: 1 }} onPress={() => startRecording('full')} />
          <Button
            label={t('startQuick')}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => startRecording('quick')}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">{t('talkTitle')}</AppText>
        <AppText color="textMuted">{t('talkHomeBody')}</AppText>
        <Button label={t('talkStart')} variant="secondary" onPress={() => router.push('/talk')} />
      </Card>

      <Card>
        <AppText variant="caption" color="textMuted">
          {t('daysPractised')}
        </AppText>
        <AppText variant="metric" accessibilityLabel={`${t('daysPractised')}: ${practisedDates.length}`}>
          {practisedDates.length}
        </AppText>
        {practisedDates.length > 0 ? (
          <AppText>
            🔥 {t('streak', { n: streakNow })} · <AppText color="textMuted">{t('bestStreak', { n: streakBest })}</AppText>
          </AppText>
        ) : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <Button label={t('progress')} variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/progress')} />
        <Button label={t('settings')} variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/settings')} />
      </View>
    </Screen>
  );
}
