import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

/**
 * Simple input-level bar for Phase 1 (driven by the recorder's ~10 Hz metering).
 * Replaced by the Skia meter fed from the PCM stream in Phase 3.
 */
const FLOOR_DB = -60;

export function LevelBar({ levelDb }: { levelDb: number | null }) {
  const t = useTheme();
  const fraction = levelDb === null ? 0 : Math.min(1, Math.max(0, (levelDb - FLOOR_DB) / -FLOOR_DB));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.pill }]}
    >
      <View
        style={[
          styles.fill,
          { width: `${fraction * 100}%`, backgroundColor: t.colors.accent, borderRadius: t.radius.pill },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 10, overflow: 'hidden' },
  fill: { height: '100%' },
});
