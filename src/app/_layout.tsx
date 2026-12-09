import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { migrate } from '@/db/migrations';
import { useT } from '@/i18n/useT';
import { configureNotificationHandler } from '@/services/reminders';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

const DATABASE_NAME = 'voicegym.db';

void SplashScreen.preventAutoHideAsync();
configureNotificationHandler();

/** Loads persisted settings into Zustand before any screen renders. */
function Bootstrap({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const hydrate = useSettingsStore((s) => s.hydrate);
  const t = useTheme();

  useEffect(() => {
    void hydrate(db);
  }, [db, hydrate]);

  useEffect(() => {
    if (hydrated) SplashScreen.hide();
  }, [hydrated]);

  if (!hydrated) return <View style={{ flex: 1, backgroundColor: t.colors.background }} />;
  return <>{children}</>;
}

export default function RootLayout() {
  const t = useTheme();
  const { t: tr } = useT();
  return (
    <SQLiteProvider
      databaseName={DATABASE_NAME}
      onInit={async (db) => {
        await migrate(db);
      }}
    >
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <Bootstrap>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: t.colors.background },
            headerTintColor: t.colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: t.colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: tr('appName') }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen
            name="workout"
            options={{ title: 'Warm-up', presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen name="results/[sessionId]" options={{ title: tr('resultsTitle') }} />
          <Stack.Screen name="talk" options={{ title: tr('talkTitle') }} />
          <Stack.Screen name="progress" options={{ title: tr('progress') }} />
          <Stack.Screen name="settings" options={{ title: tr('settings') }} />
          <Stack.Screen name="coach/session" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="coach/stop" options={{ gestureEnabled: false }} />
          <Stack.Screen name="coach/done" options={{ gestureEnabled: false }} />
        </Stack>
      </Bootstrap>
    </SQLiteProvider>
  );
}

/** Shown if startup (e.g. a DB migration) throws. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => SplashScreen.hide(), []);
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        Something went wrong
      </AppText>
      <AppText color="textMuted">{error.message}</AppText>
      <Button label="Try again" onPress={() => void retry()} />
    </Screen>
  );
}
