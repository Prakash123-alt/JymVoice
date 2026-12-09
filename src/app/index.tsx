import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { listCompletedDates } from '@/db/repositories';
import type { WorkoutMode } from '@/db/types';
import { toLocalDateKey } from '@/lib/dates';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

export default function Home() {
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const db = useSQLiteContext();
  const t = useTheme();
  const [completedDates, setCompletedDates] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listCompletedDates(db).then((d) => {
        if (active) setCompletedDates(d);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  if (!onboardingDone) return <Redirect href="/onboarding" />;

  const doneToday = completedDates[0] === toLocalDateKey(new Date());
  const start = (mode: WorkoutMode) => router.push({ pathname: '/workout', params: { mode } });

  return (
    <Screen scroll edges={['bottom']}>
      <AppText variant="title" accessibilityRole="header">
        {doneToday ? 'Done for today — nice work' : "Today's warm-up"}
      </AppText>

      <Card>
        <AppText variant="heading">Daily warm-up · 5 min</AppText>
        <AppText color="textMuted">Breath, hum, articulation, phrase drills, then hear your before/after.</AppText>
        <Button label={doneToday ? 'Do it again' : 'Start'} onPress={() => start('full')} />
      </Card>

      <Card>
        <AppText variant="heading">Quick pre-meeting · 3 min</AppText>
        <AppText color="textMuted">Quiet-friendly: low humming, no loud drills.</AppText>
        <Button label="Start quick" variant="secondary" onPress={() => start('quick')} />
      </Card>

      <Card>
        <AppText variant="caption" color="textMuted">
          Days practised
        </AppText>
        <AppText variant="metric" accessibilityLabel={`${completedDates.length} days practised`}>
          {completedDates.length}
        </AppText>
      </Card>

      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        <Button label="Progress" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/progress')} />
        <Button label="Settings" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/settings')} />
      </View>
    </Screen>
  );
}
