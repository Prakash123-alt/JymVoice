import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

const FLOOR_DB = -60;
/** Bar shape of the meter; each bar's height is this × the current level. */
const SHAPE = [0.35, 0.6, 0.85, 1, 0.75, 0.9, 0.65, 0.45, 0.3];
const HEIGHT = 40;

/** Live input level as a row of rounded bars (decorative; screens describe the state in text). */
export function LevelBar({ levelDb }: { levelDb: number | null }) {
  const t = useTheme();
  // The lime highlight is `primaryContainer` in light mode and `primary` in dark mode.
  const lime = t.scheme === 'dark' ? t.colors.primary : t.colors.primaryContainer;
  const fraction = levelDb === null ? 0 : Math.min(1, Math.max(0, (levelDb - FLOOR_DB) / -FLOOR_DB));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { height: HEIGHT, gap: t.spacing.sm }]}
    >
      {SHAPE.map((s, i) => {
        const h = Math.max(6, s * fraction * HEIGHT);
        const lit = fraction > 0.05;
        return (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: h,
                backgroundColor: !lit
                  ? t.colors.border
                  : i === 2 || i === 5
                    ? lime
                    : t.colors.secondary,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  bar: { width: 8, borderRadius: 4 },
});
