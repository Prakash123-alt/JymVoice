import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { ChoiceChips, Field } from '@/components/form';
import { AppText, Button, Card, Screen } from '@/components/ui';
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

  return (
    <Screen scroll contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <Field label={t('chooseLanguage')}>
        <ChoiceChips
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
          value={lang}
          onChange={(l) => void setLanguage(db, l)}
        />
      </Field>

      <AppText variant="display" accessibilityRole="header">
        {t('onbTitle')}
      </AppText>
      <AppText color="textMuted">{t('onbSubtitle')}</AppText>

      <Card>
        <AppText variant="heading">{t('onbHow')}</AppText>
        <AppText>{t('onbStep1')}</AppText>
        <AppText>{t('onbStep2')}</AppText>
        <AppText>{t('onbStep3')}</AppText>
      </Card>

      <AppText variant="caption" color="textMuted">
        {t('onbPrivacy')}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t('disclaimer')}
      </AppText>

      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
        <Button label={t('getStarted')} onPress={() => void finish(true)} />
        <Button label={t('skip')} variant="ghost" onPress={() => void finish(false)} />
      </View>
    </Screen>
  );
}
