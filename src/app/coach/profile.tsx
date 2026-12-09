import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { SA_NOTES } from '@/audio-metrics/drone';
import {
  EQUIPMENT,
  GOALS,
  HEALTH_FLAGS,
  LEVELS,
  SESSION_MINUTES,
  type CoachProfile,
} from '@/coach/types';
import { CheckRow, ChoiceChips, Field, MultiChips, TextField } from '@/components/form';
import {
  AppText,
  Badge,
  Button,
  Card,
  Eyebrow,
  IconCircle,
  Row,
  Screen,
  ScreenHeader,
  type IconName,
} from '@/components/ui';
import { LANGUAGE_NAMES, LANGUAGES } from '@/i18n';
import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';
import { useTheme } from '@/theme/useTheme';

/** Coach profile: goal, level, range, language, time, equipment, health notes. */
export default function CoachProfileScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const db = useSQLiteContext();
  const { t, lang } = useT();
  const theme = useTheme();
  const saved = useSettingsStore((s) => s.profile);
  const saveProfile = useSettingsStore((s) => s.saveProfile);
  const [saving, setSaving] = useState(false);

  const [p, setP] = useState<CoachProfile>(
    () =>
      saved ?? {
        name: '',
        goal: 'general',
        level: 'beginner',
        voiceRange: '',
        language: lang,
        minutes: 10,
        equipment: [],
        healthFlags: [],
        healthNotes: '',
        useSaDrone: false,
        transferLine: '',
      },
  );
  const update = <K extends keyof CoachProfile>(key: K, value: CoachProfile[K]) => setP((old) => ({ ...old, [key]: value }));

  const onSave = async () => {
    setSaving(true);
    try {
      await saveProfile(db, { ...p, name: p.name.trim(), voiceRange: p.voiceRange.trim(), transferLine: p.transferLine.trim() });
      if (next === 'check-in') router.replace('/coach/check-in');
      else router.back();
    } finally {
      setSaving(false);
    }
  };

  const equipmentIcon: Record<(typeof EQUIPMENT)[number], IconName> = {
    straw: 'air',
    glass_of_water: 'water-drop',
    mirror: 'face',
  };
  const toggleEquipment = (e: (typeof EQUIPMENT)[number], on: boolean) =>
    update('equipment', on ? [...p.equipment, e] : p.equipment.filter((x) => x !== e));

  return (
    <Screen
      scroll
      keyboard
      header={<ScreenHeader eyebrow={t('personalise')} title={t('profileTitle')} />}
      footer={
        <Button
          label={next === 'check-in' ? t('saveAndCheckIn') : t('save')}
          icon="check"
          loading={saving}
          onPress={() => void onSave()}
        />
      }
    >
      <AppText color="textMuted">{t('profileIntro')}</AppText>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <Eyebrow>{t('aboutYou')}</Eyebrow>
        <Field label={t('name')}>
          <TextField value={p.name} onChangeText={(v) => update('name', v)} autoComplete="given-name" maxLength={40} />
        </Field>

        <Field label={t('language')}>
          <ChoiceChips
            options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
            value={p.language}
            onChange={(v) => update('language', v)}
          />
        </Field>

        <Field label={t('goal')}>
          <ChoiceChips
            options={GOALS.map((g) => ({ value: g, label: t(`goal_${g}` as const) }))}
            value={p.goal}
            onChange={(v) => update('goal', v)}
          />
        </Field>

        <Field label={t('level')}>
          <ChoiceChips
            options={LEVELS.map((l) => ({ value: l, label: t(`level_${l}` as const) }))}
            value={p.level}
            onChange={(v) => update('level', v)}
          />
        </Field>

        <Field label={t('voiceRange')}>
          <TextField
            value={p.voiceRange}
            onChangeText={(v) => update('voiceRange', v)}
            placeholder={t('voiceRangeHint')}
            maxLength={40}
          />
        </Field>
      </Card>

      <Card tone="scene" padding="lg" style={{ gap: theme.spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap="sm" style={{ flex: 1 }}>
            <IconCircle name="music-note" />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{t('saNote')}</AppText>
              <AppText variant="caption" color="textMuted">
                {t('saNoteHint')}
              </AppText>
            </View>
          </Row>
          {p.useSaDrone ? <Badge label={p.saNote ?? 'C#'} /> : null}
        </Row>
        <CheckRow label={t('saDrone')} value={p.useSaDrone} onChange={(v) => update('useSaDrone', v)} />
        {p.useSaDrone ? (
          <ChoiceChips
            options={SA_NOTES.map((n) => ({ value: n, label: n }))}
            value={p.saNote ?? 'C#'}
            onChange={(v) => update('saNote', v)}
            accessibilityLabel={t('saNote')}
          />
        ) : null}
      </Card>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <Eyebrow>{t('coachSetup')}</Eyebrow>
        <Field label={t('sessionLength')}>
          <ChoiceChips
            grid
            options={SESSION_MINUTES.map((m) => ({ value: m as number, label: t('minutesShort', { n: m }) }))}
            value={p.minutes}
            onChange={(v) => update('minutes', v)}
          />
        </Field>

        <Field label={t('equipment')} hint={t('equipmentHint')}>
          {EQUIPMENT.map((e) => (
            <CheckRow
              key={e}
              icon={equipmentIcon[e]}
              iconTone={p.equipment.includes(e) ? 'highlight' : 'surface'}
              label={t(`eq_${e}` as const)}
              value={p.equipment.includes(e)}
              onChange={(on) => toggleEquipment(e, on)}
            />
          ))}
        </Field>

        <Field label={t('transferLine')} hint={t('transferLineHint')}>
          <TextField value={p.transferLine} onChangeText={(v) => update('transferLine', v)} maxLength={140} />
        </Field>
      </Card>

      <Card padding="lg" style={{ gap: theme.spacing.md }}>
        <Row gap="sm">
          <IconCircle name="favorite-border" tone="alt" />
          <AppText variant="bodyStrong" style={{ flex: 1 }}>
            {t('health')}
          </AppText>
        </Row>
        <AppText variant="caption" color="textMuted">
          {t('healthHint')}
        </AppText>
        <MultiChips
          options={HEALTH_FLAGS.map((h) => ({ value: h, label: t(`hf_${h}` as const) }))}
          values={p.healthFlags}
          onChange={(v) => update('healthFlags', v)}
        />
        <TextField
          value={p.healthNotes}
          onChangeText={(v) => update('healthNotes', v)}
          placeholder={t('healthNotes')}
          accessibilityLabel={t('healthNotes')}
          multiline
          maxLength={300}
        />
      </Card>

      <AppText variant="caption" color="textMuted" center>
        {t('disclaimer')}
      </AppText>
    </Screen>
  );
}
