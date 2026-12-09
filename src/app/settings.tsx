import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ChoiceChips } from '@/components/form';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { LANGUAGE_NAMES, LANGUAGES } from '@/i18n';
import { useT } from '@/i18n/useT';
import { deleteAllUserData } from '@/services/recordings';
import { useSettingsStore } from '@/state/settingsStore';

export default function Settings() {
  const db = useSQLiteContext();
  const resetLocal = useSettingsStore((s) => s.resetLocal);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const profile = useSettingsStore((s) => s.profile);
  const { t, lang } = useT();
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = () => {
    Alert.alert(t('deleteConfirmTitle'), t('deleteConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('deleteEverything'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAllUserData(db);
            resetLocal();
            router.dismissTo('/');
          } catch (e) {
            Alert.alert(t('couldNotDelete'), e instanceof Error ? e.message : t('tryAgain'));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <Screen scroll edges={['bottom']}>
      <Card>
        <AppText variant="heading">{t('language')}</AppText>
        <ChoiceChips
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
          value={lang}
          onChange={(l) => void setLanguage(db, l)}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t('coachProfile')}</AppText>
        {profile ? (
          <AppText color="textMuted">
            {[profile.name, t(`goal_${profile.goal}` as const), t(`level_${profile.level}` as const)]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        ) : null}
        <Button
          label={profile ? t('editProfile') : t('setUpCoach')}
          variant="secondary"
          onPress={() => router.push('/coach/profile')}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t('reminderTitle')}</AppText>
        <AppText color="textMuted">{t('reminderBody')}</AppText>
      </Card>

      <Card>
        <AppText variant="heading">{t('privacyTitle')}</AppText>
        <AppText color="textMuted">{t('privacyBody')}</AppText>
      </Card>

      <Card>
        <AppText variant="heading">{t('deleteTitle')}</AppText>
        <AppText color="textMuted">{t('deleteBody')}</AppText>
        <Button label={t('deleteTitle')} variant="danger" loading={deleting} onPress={confirmDelete} />
      </Card>
    </Screen>
  );
}
