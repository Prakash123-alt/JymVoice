import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';

import { AppText, Button } from './ui';

/** Start / pause / reset countdown for one exercise. Give it a `key` per exercise so it starts fresh. */
export function CountdownTimer({ seconds }: { seconds: number }) {
  const { t } = useT();
  const theme = useTheme();
  const [remainingMs, setRemainingMs] = useState(seconds * 1000);
  const [running, setRunning] = useState(false);
  const endsAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = Math.max(0, (endsAt.current ?? Date.now()) - Date.now());
      setRemainingMs(left);
      if (left === 0) setRunning(false);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const start = () => {
    endsAt.current = Date.now() + remainingMs;
    setRunning(true);
  };
  const done = remainingMs === 0;
  const total = seconds * 1000;
  const fraction = total > 0 ? 1 - remainingMs / total : 0;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <AppText
        variant="metric"
        center
        color={done ? 'accent' : 'text'}
        accessibilityLiveRegion="polite"
        accessibilityLabel={done ? t('timeUp') : formatClock(remainingMs)}
      >
        {done ? t('timeUp') : formatClock(remainingMs + 999)}
      </AppText>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colors.surfaceAlt, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(fraction * 100)}%`, height: '100%', backgroundColor: theme.colors.accent }} />
      </View>
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        {running ? (
          <Button label={t('timerPause')} variant="secondary" style={{ flex: 1 }} onPress={() => setRunning(false)} />
        ) : (
          <Button
            label={remainingMs === total ? t('timerStart') : t('timerResume')}
            variant="secondary"
            style={{ flex: 1 }}
            disabled={done}
            onPress={start}
          />
        )}
        <Button
          label={t('timerReset')}
          variant="ghost"
          onPress={() => {
            setRunning(false);
            setRemainingMs(total);
          }}
        />
      </View>
    </View>
  );
}
