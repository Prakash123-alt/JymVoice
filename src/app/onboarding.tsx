import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/form';
import { AppText, Badge, Button, Card, Eyebrow, IconCircle, NumberDot, Row, Screen, ThemeToggle } from '@/components/ui';
import { LANGUAGE_NAMES, LANGUAGES } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

/** Single, skippable screen: pick a language, then set up the coach (or skip). */
export default function Onboarding() {
  const db = useSQLiteContext();
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const { t, lang } = useT();
  const theme = useTheme();

  const finish = async (setUpCoach: boolean) => {
    await completeOnboarding(db);
    router.replace('/');
    if (setUpCoach) router.push({ pathname: '/coach/profile', params: { next: 'check-in' } });
  };

  const steps = [t('onbStep1'), t('onbStep2'), t('onbStep3')].map((s) => s.replace(/^\d+\.\s*/, ''));

  return (
    <Screen
      scroll
      header={
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap="xs">
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.success }} />
            <Eyebrow>{`${t('appName')} · ${t('onDevice')}`}</Eyebrow>
          </Row>
          <ThemeToggle />
        </Row>
      }
      footer={
        <>
          <Button label={t('getStarted')} icon="arrow-forward" onPress={() => void finish(true)} />
          <Button label={t('skip')} variant="ghost" onPress={() => void finish(false)} />
        </>
      }
    >
      <Card tone="highlight" padding="lg">
        <Row style={{ justifyContent: 'space-between' }}>
          <IconCircle name="graphic-eq" />
          <Badge label={t('privateOffline')} icon="lock" />
        </Row>
        <AppText variant="title" accessibilityRole="header">
          {t('onbTitle')}
        </AppText>
        <AppText color="textMuted">{t('onbSubtitle')}</AppText>
      </Card>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <AppText variant="bodyStrong">{t('chooseLanguage')}</AppText>
        <ChoiceChips
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
          value={lang}
          onChange={(l) => void setLanguage(db, l)}
          accessibilityLabel={t('chooseLanguage')}
        />
      </Card>

      <Card padding="lg">
        <AppText variant="heading">{t('onbHow')}</AppText>
        {steps.map((s, i) => (
          <Row key={i} gap="md">
            <NumberDot n={i + 1} tone={i === 0 ? 'highlight' : 'alt'} />
            <AppText style={{ flex: 1 }}>{s}</AppText>
          </Row>
        ))}
      </Card>

      <AppText variant="caption" color="textMuted" center>
        {t('onbPrivacy')} {t('disclaimer')}
      </AppText>
    </Screen>
  );
}
