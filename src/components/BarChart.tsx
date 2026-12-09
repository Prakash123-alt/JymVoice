import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

import { AppText } from './ui';

type Props = {
  values: number[];
  /** Short labels under the first and last bars. */
  startLabel?: string;
  endLabel?: string;
  /** Screen-reader summary of the whole chart. */
  accessibilityLabel: string;
  height?: number;
  /** Fixed top of the scale (e.g. 100 for scores); defaults to the largest value. */
  max?: number;
};

/** A minimal bar chart drawn with Views: one bar per value, zero shown as a thin baseline. */
export function BarChart({ values, startLabel, endLabel, accessibilityLabel, height = 96, max }: Props) {
  const t = useTheme();
  // Latest bar in lime (`primaryContainer` light / `primary` dark), the rest alternate periwinkle shades.
  const lime = t.scheme === 'dark' ? t.colors.primary : t.colors.primaryContainer;
  const top = Math.max(max ?? 0, ...values, 1);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.row, { height }]}>
        {values.map((v, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: v > 0 ? Math.max(8, (v / top) * height) : 6,
                backgroundColor:
                  v <= 0 ? t.colors.surfaceContainer : i === values.length - 1 ? lime : i % 2 ? t.colors.secondary : `${t.colors.secondary}99`,
                borderRadius: 999,
              },
            ]}
          />
        ))}
      </View>
      {startLabel || endLabel ? (
        <View style={styles.labels}>
          <AppText variant="caption" color="textMuted">
            {startLabel ?? ''}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {endLabel ?? ''}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { flex: 1 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
});
