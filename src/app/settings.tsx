import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { deleteAllUserData } from '@/services/recordings';
import { useSettingsStore } from '@/state/settingsStore';

export default function Settings() {
  const db = useSQLiteContext();
  const resetLocal = useSettingsStore((s) => s.resetLocal);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = () => {
    Alert.alert(
      'Delete all data?',
      'This permanently removes every recording, session and setting from this phone. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAllUserData(db);
              resetLocal();
              router.dismissTo('/');
            } catch (e) {
              Alert.alert('Could not delete', e instanceof Error ? e.message : 'Please try again.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen scroll edges={['bottom']}>
      <Card>
        <AppText variant="heading">Daily reminder</AppText>
        <AppText color="textMuted">Reminder time settings arrive in Phase 5.</AppText>
      </Card>

      <Card>
        <AppText variant="heading">Privacy</AppText>
        <AppText color="textMuted">
          All recordings and measurements are stored and processed only on this phone. Nothing is uploaded.
        </AppText>
      </Card>

      <Card>
        <AppText variant="heading">Delete all data</AppText>
        <AppText color="textMuted">Removes all recordings, history and settings.</AppText>
        <Button label="Delete all data" variant="danger" loading={deleting} onPress={confirmDelete} />
      </Card>
    </Screen>
  );
}
