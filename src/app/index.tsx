import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TabBar } from '@/components/TabBar';
import {
  AppText,
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  IconCircle,
  ListRow,
  Row,
  Screen,
  ThemeToggle,
  type IconName,
  type Tone,
} from '@/components/ui';
import { listCoachCompletedDates } from '@/db/coachRepository';
import { listCompletedDates } from '@/db/repositories';
import { listTalkDates } from '@/db/talkRepository';
import type { WorkoutMode } from '@/db/types';
import { useT } from '@/i18n/useT';
import { toLocalDateKey } from '@/lib/dates';
import { bestStreak, currentStreak } from '@/lib/streaks';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

/** Tall tappable bento card with an icon on top and a title/caption below. */
function SceneCard({
  title,
  caption,
  icon,
  tone,
  iconTone,
  onPress,
}: {
  title: string;
  caption: string;
  icon: IconName;
  tone: Tone;
  iconTone: Tone;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${caption}`}
      onPress={onPress}
      style={({ pressed }) => [styles.scene, { opacity: pressed ? 0.9 : 1 }]}
    >
      <Card tone={tone} style={[styles.sceneCard, { gap: theme.spacing.lg }]}>
        <Row style={styles.between}>
          <IconCircle name={icon} tone={iconTone} />
          <Icon name="north-east" color="textMuted" />
        </Row>
        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="caption" color="textMuted">
            {caption}
          </AppText>
        </View>
      </Card>
    </Pressable>
  );
}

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

  const hour = new Date().getHours();
  const hello = profile?.name
    ? t('greeting', { name: profile.name })
    : t(hour < 12 ? 'goodMorning' : hour < 17 ? 'goodAfternoon' : 'goodEvening');
  const status = [streakNow > 0 ? t('streak', { n: streakNow }) : null, t('onDevice')].filter(Boolean).join(' · ');

  return (
    <Screen
      scroll
      header={
        <Row>
          <IconCircle name="graphic-eq" size={48} />
          <View accessible accessibilityRole="header" accessibilityLabel={`${hello}. ${status}`} style={styles.flex}>
            <Card tone="highlight" style={styles.greeting}>
              <AppText variant="bodyStrong">{hello}</AppText>
              <AppText variant="caption" color="textMuted">
                {status}
              </AppText>
            </Card>
          </View>
          <IconButton icon="settings" label={t('settings')} onPress={() => router.push('/settings')} />
          <ThemeToggle />
        </Row>
      }
      footer={<TabBar current="home" />}
    >
      <AppText variant="title" accessibilityRole="header">
        {doneToday ? t('doneToday') : t('homeTitle')}
      </AppText>

      <Card tone="container" style={{ padding: theme.spacing.sm }}>
        <View accessibilityLabel={t('todaySessions')} style={[styles.row, { gap: theme.spacing.sm }]}>
          <SceneCard
            title={t('coachCardTitle')}
            caption={profile ? t('minutesShort', { n: profile.minutes }) : t('setUpCoach')}
            icon="wb-sunny"
            tone="scene"
            iconTone="surface"
            onPress={startCoach}
          />
          <SceneCard
            title={t('recordCardTitle')}
            caption={t('recordCardBody')}
            icon="mic"
            tone="surface"
            iconTone="highlight"
            onPress={() => startRecording('full')}
          />
        </View>
        <Card style={styles.strip}>
          <Row gap="sm" style={styles.flex}>
            <IconCircle name="record-voice-over" tone="alt" size={36} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{t('talkTitle')}</AppText>
              <AppText variant="caption" color="textMuted">
                {t('talkHomeBody')}
              </AppText>
            </View>
          </Row>
          <Button label={t('start')} icon="play-arrow" onPress={() => router.push('/talk')} />
        </Card>
      </Card>

      <Card padding="md">
        <Row style={[styles.between, { paddingHorizontal: theme.spacing.xs, paddingBottom: theme.spacing.xs }]}>
          <Row gap="sm" style={styles.flex}>
            <Icon name="bolt" />
            <View style={styles.flex}>
              <AppText variant="heading">{t('tabCoach')}</AppText>
              <AppText variant="caption" color="textMuted">
                {profile ? t('checkInStart') : t('setUpCoach')}
              </AppText>
            </View>
          </Row>
          <IconButton icon="north-east" label={t('checkInStart')} tone="primary" onPress={startCoach} />
        </Row>
        <ListRow
          icon="tune"
          title={t('coachProfile')}
          subtitle={
            profile
              ? [t(`goal_${profile.goal}` as const), profile.useSaDrone ? `Sa: ${profile.saNote ?? 'C#'}` : null]
                  .filter(Boolean)
                  .join(' · ')
              : t('setUpCoach')
          }
          onPress={() => router.push('/coach/profile')}
        />
        <ListRow
          icon="bar-chart"
          title={t('practiceLog')}
          subtitle={t('daysCount', { n: practisedDates.length })}
          onPress={() => router.push('/progress')}
        />
        <ListRow
          icon="timer"
          title={t('wkTitleQuick')}
          subtitle={t('startQuick')}
          onPress={() => startRecording('quick')}
        />
        <ListRow
          icon="local-fire-department"
          title={streakNow > 0 ? t('streak', { n: streakNow }) : t('noStreakYet')}
          subtitle={t('bestStreak', { n: streakBest })}
          trailing={doneToday ? <Badge label={t('today')} tone="highlight" icon="check" /> : null}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  between: { justifyContent: 'space-between' },
  scene: { flex: 1 },
  sceneCard: { flex: 1, justifyContent: 'space-between' },
  greeting: { borderRadius: 999, paddingVertical: 6, paddingHorizontal: 18, gap: 0 },
  strip: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, paddingVertical: 8, paddingLeft: 12, paddingRight: 8 },
});
