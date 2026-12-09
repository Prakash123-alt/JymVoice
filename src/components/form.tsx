import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { MIN_TOUCH } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './ui';

type Option<T extends string | number> = { value: T; label: string };

function Chip({
  label,
  selected,
  onPress,
  role,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox';
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          borderRadius: t.radius.pill,
          borderColor: selected ? t.colors.primary : t.colors.border,
          backgroundColor: selected ? t.colors.primary : t.colors.surface,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <AppText variant="body" color={selected ? 'onPrimary' : 'text'}>
        {selected && role === 'checkbox' ? `✓ ${label}` : label}
      </AppText>
    </Pressable>
  );
}

/** Single choice, shown as wrapping chips. */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" style={styles.wrap}>
      {options.map((o) => (
        <Chip key={String(o.value)} label={o.label} role="radio" selected={o.value === value} onPress={() => onChange(o.value)} />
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
        <Chip key={o.value} label={o.label} role="checkbox" selected={values.includes(o.value)} onPress={() => toggle(o.value)} />
      ))}
    </View>
  );
}

/** A label, optional hint, and the control below it. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm }}>
      <AppText variant="heading">{label}</AppText>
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
          backgroundColor: t.colors.surface,
          borderColor: t.colors.border,
          borderRadius: t.radius.md,
        },
        props.style,
      ]}
    />
  );
}

/** A full-width toggle row (checkbox). */
export function CheckRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={[styles.checkRow, { gap: t.spacing.sm }]}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: value ? t.colors.primary : t.colors.border,
            backgroundColor: value ? t.colors.primary : 'transparent',
            borderRadius: t.radius.sm / 2,
          },
        ]}
      >
        {value ? (
          <AppText variant="caption" color="onPrimary">
            ✓
          </AppText>
        ) : null}
      </View>
      <AppText style={styles.flex}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  input: { minHeight: MIN_TOUCH, paddingHorizontal: 14, paddingVertical: 10, borderWidth: StyleSheet.hairlineWidth },
  checkRow: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center' },
  box: { width: 24, height: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
