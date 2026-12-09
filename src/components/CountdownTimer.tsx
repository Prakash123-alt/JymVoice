import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';

import { AppText, Button, Eyebrow, Row } from './ui';

const TICKS = 25;
const SIZE = 208;
const RADIUS = 88;

/** Radial tick gauge: ticks light up as the exercise progresses (270° arc, drawn with Views). */
function Gauge({ fraction }: { fraction: number }) {
  const t = useTheme();
  const lit = Math.round(fraction * TICKS);
  return (
    <View style={{ width: SIZE, height: SIZE }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: TICKS }, (_, i) => {
        const angle = -135 + (270 * i) / (TICKS - 1);
        const on = i < lit;
        return (
          <View
            key={i}
            style={[
              styles.tick,
              {
                backgroundColor: on ? t.colors.secondary : t.colors.border,
                transform: [{ rotate: `${angle}deg` }, { translateY: -RADIUS }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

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
      if (left === 0) {
        setRunning(false);
        AccessibilityInfo.announceForAccessibility(t('timeUp'));
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, t]);

  const start = () => {
    endsAt.current = Date.now() + remainingMs;
    setRunning(true);
  };
  const done = remainingMs === 0;
  const total = seconds * 1000;
  const fraction = total > 0 ? 1 - remainingMs / total : 0;

  return (
    <View style={{ gap: theme.spacing.md, alignItems: 'center' }}>
      <View style={styles.gaugeWrap}>
        <Gauge fraction={fraction} />
        <View style={styles.center}>
          <AppText
            variant="timer"
            color={done ? 'success' : 'text'}
            accessibilityLabel={done ? t('timeUp') : formatClock(remainingMs + 999)}
          >
            {done ? '0:00' : formatClock(remainingMs + 999)}
          </AppText>
          <Eyebrow>{done ? t('timeUp') : formatClock(total)}</Eyebrow>
        </View>
      </View>
      <Row gap="sm" style={styles.full}>
        {running ? (
          <Button label={t('timerPause')} icon="pause" variant="secondary" large style={styles.flex} onPress={() => setRunning(false)} />
        ) : (
          <Button
            label={remainingMs === total ? t('timerStart') : t('timerResume')}
            icon="play-arrow"
            variant="highlight"
            large
            style={styles.flex}
            disabled={done}
            onPress={start}
          />
        )}
        <Button
          label={t('timerReset')}
          icon="replay"
          variant="outline"
          large
          onPress={() => {
            setRunning(false);
            setRemainingMs(total);
          }}
        />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  gaugeWrap: { width: SIZE, height: SIZE - 24, alignItems: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
  tick: { position: 'absolute', left: SIZE / 2 - 2, top: SIZE / 2 - 7, width: 4, height: 14, borderRadius: 2 },
  full: { alignSelf: 'stretch' },
  flex: { flex: 1 },
});
