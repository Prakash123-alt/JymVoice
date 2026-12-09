import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { MIN_TOUCH } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText, Icon, IconCircle, type IconName, type Tone } from './ui';

type Option<T extends string | number> = { value: T; label: string };

function Chip({
  label,
  selected,
  onPress,
  role,
  grid,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox';
  grid: boolean;
}) {
  const t = useTheme();
  // Single choice: solid primary. Multiple choice: lime highlight with a tick.
  const multi = role === 'checkbox';
  const bg = selected ? (multi ? t.colors.primaryContainer : t.colors.primary) : t.colors.surface;
  const fg = selected ? (multi ? 'onPrimaryContainer' : 'onPrimary') : 'text';
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        grid && styles.gridChip,
        {
          gap: t.spacing.xs,
          borderColor: selected ? t.colors.primary : t.colors.border,
          backgroundColor: bg,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {selected && multi ? <Icon name="check" size={18} color={fg} /> : null}
      <AppText variant={selected ? 'bodyStrong' : 'body'} color={fg} center style={styles.shrink}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Single choice, shown as wrapping chips (or equal-width cells with `grid`). */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
  grid = false,
  accessibilityLabel,
}: {
  options: readonly Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
  grid?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.wrap, grid && styles.grid]}>
      {options.map((o) => (
        <Chip
          key={String(o.value)}
          label={o.label}
          role="radio"
          grid={grid}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </View>
  );
}

/** Multiple choice, shown as wrapping chips. */
export function MultiChips<T extends string>({
  options,
  values,
  onChange,
}: {
  options: readonly Option<T>[];
  values: readonly T[];
  onChange: (v: T[]) => void;
}) {
  const toggle = (v: T) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          role="checkbox"
          grid={false}
          selected={values.includes(o.value)}
          onPress={() => toggle(o.value)}
        />
      ))}
    </View>
  );
}

/** A label, optional hint, and the control below it. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm }}>
      <AppText variant="bodyStrong">{label}</AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

export function TextField(props: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.colors.textMuted}
      {...props}
      style={[
        t.typography.body,
        styles.input,
        {
          color: t.colors.text,
          backgroundColor: t.colors.surfaceAlt,
          borderColor: t.colors.border,
          borderRadius: t.radius.md,
        },
        props.multiline && styles.multiline,
        props.style,
      ]}
    />
  );
}

/** A checkbox square, used at the end of toggle rows. */
function CheckBox({ value }: { value: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.box,
        {
          borderColor: value ? t.colors.primary : t.colors.outline,
          backgroundColor: value ? t.colors.primary : 'transparent',
        },
      ]}
    >
      {value ? <Icon name="check" size={18} color="onPrimary" /> : null}
    </View>
  );
}

/** A full-width pill toggle row (checkbox), optionally with an icon and a hint. */
export function CheckRow({
  label,
  hint,
  icon,
  iconTone = 'surface',
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  icon?: IconName;
  iconTone?: Tone;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [
        styles.checkRow,
        { gap: t.spacing.md, backgroundColor: t.colors.surfaceAlt, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      {icon ? <IconCircle name={icon} tone={iconTone} /> : null}
      <View style={[styles.flex, { gap: 2 }]}>
        <AppText variant={hint ? 'bodyStrong' : 'body'}>{label}</AppText>
        {hint ? (
          <AppText variant="caption" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <CheckBox value={value} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexWrap: 'nowrap' },
  chip: {
    flexDirection: 'row',
    minHeight: MIN_TOUCH,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  gridChip: { flex: 1, paddingHorizontal: 4 },
  shrink: { flexShrink: 1 },
  input: { minHeight: MIN_TOUCH, paddingHorizontal: 16, paddingVertical: 12, borderWidth: StyleSheet.hairlineWidth },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  checkRow: {
    minHeight: MIN_TOUCH + 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
