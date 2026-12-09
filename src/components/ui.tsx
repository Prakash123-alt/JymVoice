import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { MIN_TOUCH, type ColorName, type TypographyVariant } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorName;
  center?: boolean;
};

export function AppText({ variant = 'body', color = 'text', center, style, ...rest }: AppTextProps) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[t.typography[variant], { color: t.colors[color] }, center && styles.center, style]}
    />
  );
}

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, scroll = false, edges = ['top', 'bottom'], contentStyle }: ScreenProps) {
  const t = useTheme();
  const inner = [{ padding: t.spacing.lg, gap: t.spacing.md }, contentStyle];
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: t.colors.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner}>{children}</ScrollView>
      ) : (
        <View style={[styles.flex, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const t = useTheme();
  const bg: Record<ButtonVariant, string> = {
    primary: t.colors.primary,
    secondary: t.colors.surfaceAlt,
    danger: t.colors.danger,
    ghost: 'transparent',
  };
  const fg: Record<ButtonVariant, ColorName> = {
    primary: 'onPrimary',
    secondary: 'text',
    danger: 'onDanger',
    ghost: 'primary',
  };
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg[variant], borderRadius: t.radius.md, opacity: inactive ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={t.colors[fg[variant]]} />
      ) : (
        <AppText variant="heading" color={fg[variant]}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.colors.surface,
          borderColor: t.colors.border,
          borderRadius: t.radius.lg,
          padding: t.spacing.md,
          gap: t.spacing.sm,
        },
        styles.card,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  button: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderWidth: StyleSheet.hairlineWidth },
});
