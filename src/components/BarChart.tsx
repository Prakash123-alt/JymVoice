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
                height: v > 0 ? Math.max(4, (v / top) * height) : 2,
                backgroundColor: v > 0 ? t.colors.primary : t.colors.border,
                borderRadius: 3,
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
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { flex: 1 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
