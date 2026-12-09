import { router } from 'expo-router';

import { MSG } from '@/coach/messages';
import { AppText, Button, Card, Eyebrow, IconCircle, ListRow, Row, Screen, ScreenHeader } from '@/components/ui';
import { pick } from '@/i18n';
import { useT } from '@/i18n/useT';

/** Shown for red-flag symptoms: no exercises, see an ENT doctor or speech-language pathologist. */
export default function StopScreen() {
  const { t, lang } = useT();
  const home = () => router.dismissTo('/');
  return (
    <Screen
      scroll
      header={<ScreenHeader eyebrow={t('vocalCare')} title={t('stopTitle')} back={home} backLabel={t('backHome')} />}
      footer={<Button label={t('backHome')} icon="home" onPress={home} />}
    >
      <Card tone="danger" padding="lg">
        <Row gap="sm">
          <IconCircle name="health-and-safety" />
          <Eyebrow>{t('vocalCare')}</Eyebrow>
        </Row>
        <AppText variant="title" accessibilityRole="header">
          {t('stopTitle')}
        </AppText>
        <AppText>{pick(MSG.stopRedFlag, lang)}</AppText>
      </Card>

      <Card>
        <ListRow icon="medical-services" title={t('safety')} subtitle={t('disclaimer')} />
      </Card>
    </Screen>
  );
}
