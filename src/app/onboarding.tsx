import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

/** Single, skippable screen. Either button gets the user into the app immediately. */
export default function Onboarding() {
  const db = useSQLiteContext();
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);
  const t = useTheme();

  const finish = async (startWorkout: boolean) => {
    await completeOnboarding(db);
    router.replace('/');
    if (startWorkout) router.push({ pathname: '/workout', params: { mode: 'full' } });
  };

  return (
    <Screen scroll contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <AppText variant="display" accessibilityRole="header">
        5 minutes to a clearer voice
      </AppText>
      <AppText color="textMuted">
        A daily warm-up for clearer articulation, steadier pace and consistent volume.
      </AppText>

      <Card>
        <AppText variant="heading">How it works</AppText>
        <AppText>1. Record one sentence (10 seconds)</AppText>
        <AppText>2. Follow a short guided warm-up</AppText>
        <AppText>3. Record it again and hear the difference</AppText>
      </Card>

      <AppText variant="caption" color="textMuted">
        Your recordings stay on this phone. No account needed.
      </AppText>

      <View style={{ gap: t.spacing.sm, marginTop: t.spacing.md }}>
        <Button label="Start my first warm-up" onPress={() => void finish(true)} />
        <Button label="Skip" variant="ghost" onPress={() => void finish(false)} />
      </View>
    </Screen>
  );
}
