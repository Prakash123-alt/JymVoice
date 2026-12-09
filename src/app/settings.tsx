import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { CheckRow, ChoiceChips, Field } from '@/components/form';
import { AppText, Button, Card, Eyebrow, ListRow, Screen, ScreenHeader } from '@/components/ui';
import { LANGUAGE_NAMES, LANGUAGES } from '@/i18n';
import { useT } from '@/i18n/useT';
import { deleteAllUserData } from '@/services/recordings';
import { cancelReminders, parseTime, scheduleDailyReminder } from '@/services/reminders';
import { useSettingsStore } from '@/state/settingsStore';
import type { ThemeMode } from '@/theme/tokens';

export default function Settings() {
  const db = useSQLiteContext();
  const resetLocal = useSettingsStore((s) => s.resetLocal);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const profile = useSettingsStore((s) => s.profile);
  const readAloud = useSettingsStore((s) => s.readAloud);
  const setReadAloud = useSettingsStore((s) => s.setReadAloud);
  const reminderTime = useSettingsStore((s) => s.reminderTime);
  const setReminderTime = useSettingsStore((s) => s.setReminderTime);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const { t, lang } = useT();
  const [deleting, setDeleting] = useState(false);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);

  const reminder = parseTime(reminderTime);
  const applyReminder = async (hhmm: string | null) => {
    if (hhmm === null) {
      await cancelReminders();
      await setReminderTime(db, null);
      setReminderMsg(null);
      return;
    }
    const ok = await scheduleDailyReminder(hhmm, lang);
    if (ok) {
      await setReminderTime(db, hhmm);
      setReminderMsg(t('reminderSet', { time: hhmm }));
    } else {
      await setReminderTime(db, null);
      setReminderMsg(t('reminderDenied'));
    }
  };
  const pad = (n: number) => String(n).padStart(2, '0');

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
            await cancelReminders();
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

  const themes: { value: ThemeMode; label: string }[] = [
    { value: 'system', label: t('themeSystem') },
    { value: 'light', label: t('themeLight') },
    { value: 'dark', label: t('themeDark') },
  ];

  return (
    <Screen scroll header={<ScreenHeader title={t('settings')} />}>
      <Card>
        <Eyebrow>{t('language')}</Eyebrow>
        <ChoiceChips
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
          value={lang}
          onChange={(l) => void setLanguage(db, l)}
          accessibilityLabel={t('language')}
        />
      </Card>

      <Card>
        <Eyebrow>{t('appearance')}</Eyebrow>
        <ChoiceChips
          grid
          options={themes}
          value={themeMode}
          onChange={(m) => void setThemeMode(db, m)}
          accessibilityLabel={t('appearance')}
        />
      </Card>

      <Card>
        <Eyebrow>{t('coachProfile')}</Eyebrow>
        <ListRow
          icon="tune"
          iconTone="highlight"
          title={profile ? t('editProfile') : t('setUpCoach')}
          subtitle={
            profile
              ? [profile.name, t(`goal_${profile.goal}` as const), t(`level_${profile.level}` as const)]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
          onPress={() => router.push('/coach/profile')}
        />
      </Card>

      <Card>
        <Eyebrow>{t('sessionControls')}</Eyebrow>
        <CheckRow
          icon="volume-up"
          label={t('readAloud')}
          hint={t('readAloudHint')}
          value={readAloud}
          onChange={(v) => void setReadAloud(db, v)}
        />
        <CheckRow
          icon="notifications-none"
          label={t('reminderTitle')}
          hint={reminder ? t('reminderSet', { time: `${pad(reminder.hour)}:${pad(reminder.minute)}` }) : t('reminderOn')}
          value={reminder !== null}
          onChange={(on) => void applyReminder(on ? '08:00' : null)}
        />
        {reminder ? (
          <Field label={t('reminderAt')}>
            <ChoiceChips
              options={[6, 7, 8, 9, 10, 12, 15, 17, 18, 19, 20, 21].map((h) => ({ value: h, label: `${pad(h)}:—` }))}
              value={reminder.hour}
              onChange={(h) => void applyReminder(`${pad(h)}:${pad(reminder.minute)}`)}
            />
            <ChoiceChips
              grid
              options={[0, 15, 30, 45].map((m) => ({ value: m, label: `—:${pad(m)}` }))}
              value={reminder.minute}
              onChange={(m) => void applyReminder(`${pad(reminder.hour)}:${pad(m)}`)}
            />
          </Field>
        ) : null}
        {reminderMsg ? (
          <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
            {reminderMsg}
          </AppText>
        ) : null}
      </Card>

      <Card>
        <Eyebrow>{t('privacyTitle')}</Eyebrow>
        <ListRow icon="lock" iconTone="highlight" title={t('privateOffline')} subtitle={t('privacyBody')} />
      </Card>

      <Card>
        <Eyebrow>{t('deleteTitle')}</Eyebrow>
        <AppText variant="caption" color="textMuted">
          {t('deleteBody')}
        </AppText>
        <Button label={t('deleteTitle')} icon="delete-outline" variant="danger" loading={deleting} onPress={confirmDelete} />
      </Card>

      <AppText variant="caption" color="textMuted" center>
        {t('footerPrivate')}
      </AppText>
    </Screen>
  );
}
