import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';
import { MIN_TOUCH } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText, Icon, type IconName } from './ui';

type Tab = 'home' | 'coach' | 'progress';

/** Pill navigation shown at the bottom of Home and Progress. */
export function TabBar({ current }: { current: Tab }) {
  const theme = useTheme();
  const { t } = useT();
  const hasProfile = useSettingsStore((s) => s.profile !== null);
  const tabs: { id: Tab; label: string; icon: IconName; go: () => void }[] = [
    { id: 'home', label: t('home'), icon: 'home', go: () => router.dismissTo('/') },
    {
      id: 'coach',
      label: t('tabCoach'),
      icon: 'record-voice-over',
      go: () =>
        hasProfile
          ? router.push('/coach/check-in')
          : router.push({ pathname: '/coach/profile', params: { next: 'check-in' } }),
    },
    { id: 'progress', label: t('progress'), icon: 'insights', go: () => router.push('/progress') },
  ];
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
    >
      {tabs.map((tab) => {
        const active = tab.id === current;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={active ? undefined : tab.go}
            style={({ pressed }) => [
              styles.tab,
              { backgroundColor: active ? theme.colors.primary : 'transparent', opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Icon name={tab.icon} color={active ? 'onPrimary' : 'textMuted'} />
            <AppText variant="label" color={active ? 'onPrimary' : 'textMuted'} style={styles.label}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: MIN_TOUCH + 8, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { textTransform: 'none', letterSpacing: 0.2 },
});
