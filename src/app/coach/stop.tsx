import { router, Stack } from 'expo-router';

import { MSG } from '@/coach/messages';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';

/** Shown for red-flag symptoms: no exercises, see an ENT doctor or speech-language pathologist. */
export default function StopScreen() {
  const { t, lang } = useT();
  return (
    <>
      <Stack.Screen options={{ title: t('stopTitle'), headerBackVisible: false }} />
      <Screen scroll edges={['bottom']}>
        <AppText variant="title" accessibilityRole="header">
          {t('stopTitle')}
        </AppText>
        <Card>
          <AppText>{pick(MSG.stopRedFlag, lang)}</AppText>
        </Card>
        <AppText variant="caption" color="textMuted">
          {t('disclaimer')}
        </AppText>
        <Button label={t('backHome')} onPress={() => router.dismissTo('/')} />
      </Screen>
    </>
  );
}
