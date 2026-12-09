import { MaterialIcons } from '@react-native-vector-icons/material-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/i18n/useT';
import { useSettingsStore } from '@/state/settingsStore';
import { LARGE_TOUCH, MIN_TOUCH, motion, type ColorName, type TypographyVariant } from '@/theme/tokens';
import { useTheme, type Theme } from '@/theme/useTheme';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

// ---------------------------------------------------------------- tone
/**
 * Foreground colours for content placed on a tinted surface. `AppText` and
 * `Icon` read this so "text" / "textMuted" stay legible on lime, periwinkle
 * or error-container cards without every screen passing colours.
 */
export type Tone = 'surface' | 'alt' | 'container' | 'highlight' | 'scene' | 'danger' | 'primary' | 'recording';

const TONE: Record<Tone, { bg: ColorName; fg: ColorName | null }> = {
  surface: { bg: 'surface', fg: null },
  alt: { bg: 'surfaceAlt', fg: null },
  container: { bg: 'surfaceContainer', fg: null },
  highlight: { bg: 'primaryContainer', fg: 'onPrimaryContainer' },
  scene: { bg: 'secondaryContainer', fg: 'onSecondaryContainer' },
  danger: { bg: 'dangerContainer', fg: 'onDangerContainer' },
  primary: { bg: 'primary', fg: 'onPrimary' },
  recording: { bg: 'recording', fg: 'onRecording' },
};

const ToneContext = createContext<Tone>('surface');

function useInk(theme: Theme, color: ColorName | undefined): string {
  const tone = useContext(ToneContext);
  const fg = TONE[tone].fg;
  const c = color ?? 'text';
  if (fg && c === 'text') return theme.colors[fg];
  // 80% of the on-colour keeps AA contrast on every tinted surface.
  if (fg && c === 'textMuted') return `${theme.colors[fg]}CC`;
  return theme.colors[c];
}

export const toneBackground = (theme: Theme, tone: Tone) => theme.colors[TONE[tone].bg];

// ---------------------------------------------------------------- text & icons
type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorName;
  center?: boolean;
};

export function AppText({ variant = 'body', color, center, style, ...rest }: AppTextProps) {
  const t = useTheme();
  const ink = useInk(t, color);
  return <Text {...rest} style={[t.typography[variant], { color: ink }, center && styles.center, style]} />;
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: ColorName }) {
  const t = useTheme();
  const ink = useInk(t, color);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <MaterialIcons name={name} size={size} color={ink} />
    </View>
  );
}

/** Round icon chip, as used at the start of bento rows and cards. */
export function IconCircle({ name, tone = 'surface', size = 40 }: { name: IconName; tone?: Tone; size?: number }) {
  const t = useTheme();
  return (
    <ToneContext.Provider value={tone}>
      <View
        style={[
          styles.iconCircle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: toneBackground(t, tone) },
        ]}
      >
        <Icon name={name} size={Math.round(size * 0.5)} />
      </View>
    </ToneContext.Provider>
  );
}

/** Small uppercase label above a heading or group. */
export function Eyebrow({ children, color = 'textMuted', center }: { children: ReactNode; color?: ColorName; center?: boolean }) {
  return (
    <AppText variant="label" color={color} center={center}>
      {children}
    </AppText>
  );
}

// ---------------------------------------------------------------- motion
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

/** Gently pulsing dot for "recording / listening" states (static when reduce-motion is on). */
export function PulseDot({ color = 'onRecording', size = 8 }: { color?: ColorName; size?: number }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const half = motion.recordingPulse / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: half, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: half, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors[color], opacity }}
    />
  );
}

// ---------------------------------------------------------------- layout
type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  /** Fixed at the top (usually a `ScreenHeader`). */
  header?: ReactNode;
  /** Fixed at the bottom (the screen's primary action). */
  footer?: ReactNode;
  /** Lift content above the on-screen keyboard (screens with text inputs). */
  keyboard?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, scroll = false, header, footer, keyboard = false, contentStyle }: ScreenProps) {
  const t = useTheme();
  const inner = [{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg, gap: t.spacing.md }, contentStyle];
  const body = scroll ? (
    <ScrollView style={styles.flex} contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, inner]}>{children}</View>
  );
  const content = (
    <>
      {header ? <View style={{ paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md }}>{header}</View> : null}
      {body}
      {footer ? <View style={{ paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md, gap: t.spacing.sm }}>{footer}</View> : null}
    </>
  );
  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: t.colors.background }]}>
      {keyboard ? (
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

/** Centred-spinner placeholder for screens that load from the database. */
export function LoadingScreen() {
  const t = useTheme();
  return (
    <Screen contentStyle={styles.centerFill}>
      <ActivityIndicator color={t.colors.text} size="large" />
    </Screen>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'surface',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: Tone;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: toneBackground(t, tone),
          borderColor: t.colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <ToneContext.Provider value={tone}>
        <Icon name={icon} />
      </ToneContext.Provider>
    </Pressable>
  );
}

/** Light ↔ dark switch shown in every header. Persisted in settings. */
export function ThemeToggle() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { t } = useT();
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const dark = theme.scheme === 'dark';
  return (
    <IconButton
      icon={dark ? 'light-mode' : 'dark-mode'}
      label={dark ? t('themeToLight') : t('themeToDark')}
      onPress={() => void setThemeMode(db, dark ? 'light' : 'dark')}
    />
  );
}

type HeaderProps = {
  title: string;
  eyebrow?: string;
  /** "back" pops the stack, "close" too but with an ✕; a function is a custom back action. */
  back?: 'back' | 'close' | (() => void) | null;
  backLabel?: string;
  /** Large left-aligned title (top-level screens) instead of a centred one. */
  large?: boolean;
  right?: ReactNode;
  /** Replaces the eyebrow/title block (e.g. a progress indicator). */
  center?: ReactNode;
};

export function ScreenHeader({ title, eyebrow, back = 'back', backLabel, large = false, right, center }: HeaderProps) {
  const t = useTheme();
  const { t: tr } = useT();
  const onBack = typeof back === 'function' ? back : () => router.back();
  const backButton = back ? (
    <IconButton icon={back === 'close' ? 'close' : 'arrow-back'} label={backLabel ?? tr(back === 'close' ? 'close' : 'back')} onPress={onBack} />
  ) : null;
  const titleBlock = center ?? (
    <View style={[styles.flex, { gap: 2 }]}>
      {eyebrow ? <Eyebrow center={!large}>{eyebrow}</Eyebrow> : null}
      <AppText variant={large ? 'title' : 'heading'} center={!large} accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
  return (
    <View style={[styles.header, { gap: t.spacing.sm }]}>
      {backButton ?? (large ? null : <View style={styles.headerSpacer} />)}
      {titleBlock}
      <View style={[styles.headerRight, { gap: t.spacing.xs }]}>{right ?? <ThemeToggle />}</View>
    </View>
  );
}

/** Progress pills for multi-step flows: done, current (wider) and upcoming. */
export function StepDots({ index, count, label }: { index: number; count: number; label: string }) {
  const t = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.row, { gap: t.spacing.xs }]}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            width: i === index ? 24 : 12,
            height: 6,
            borderRadius: 3,
            backgroundColor: i <= index ? t.colors.primary : t.colors.border,
          }}
        />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- buttons
type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'highlight' | 'danger' | 'recording' | 'ghost';

const BUTTON_TONE: Record<ButtonVariant, Tone | null> = {
  primary: 'primary',
  secondary: 'alt',
  outline: 'surface',
  highlight: 'highlight',
  danger: 'danger',
  recording: 'recording',
  ghost: null,
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** 56dp tall, for the live session and other arm's-length screens. */
  large?: boolean;
  /** Show the selected state (choice buttons such as yes / mostly / no). */
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  large = false,
  selected,
  disabled = false,
  loading = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const t = useTheme();
  const tone = BUTTON_TONE[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading, selected }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: large ? LARGE_TOUCH : MIN_TOUCH,
          backgroundColor: tone ? toneBackground(t, tone) : 'transparent',
          borderColor: variant === 'outline' ? t.colors.border : 'transparent',
          gap: t.spacing.xs,
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <ToneContext.Provider value={tone ?? 'surface'}>
        {loading ? (
          <ActivityIndicator color={tone && TONE[tone].fg ? t.colors[TONE[tone].fg] : t.colors.text} />
        ) : (
          <>
            {icon ? <Icon name={icon} size={20} /> : null}
            <AppText variant="bodyStrong" center style={styles.shrink}>
              {label}
            </AppText>
          </>
        )}
      </ToneContext.Provider>
    </Pressable>
  );
}

// ---------------------------------------------------------------- surfaces
export function Card({
  children,
  tone = 'surface',
  padding = 'md',
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  padding?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <ToneContext.Provider value={tone}>
      <View
        style={[
          {
            backgroundColor: toneBackground(t, tone),
            borderRadius: t.radius.lg,
            padding: t.spacing[padding],
            gap: t.spacing.sm,
          },
          style,
        ]}
      >
        {children}
      </View>
    </ToneContext.Provider>
  );
}

/** Pill-shaped status tag (intensity, "mic live", streak…). Always text, never colour alone. */
export function Badge({
  label,
  tone = 'surface',
  icon,
  pulse = false,
  accessibilityLabel,
}: {
  label: string;
  tone?: Tone;
  icon?: IconName;
  pulse?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const fg = TONE[tone].fg;
  return (
    <ToneContext.Provider value={tone}>
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={accessibilityLabel ?? label}
        style={[styles.badge, { backgroundColor: toneBackground(t, tone), gap: t.spacing.xs }]}
      >
        {pulse ? <PulseDot color={fg ?? 'text'} /> : null}
        {icon ? <Icon name={icon} size={14} /> : null}
        <AppText variant="label" style={styles.shrink}>
          {label}
        </AppText>
      </View>
    </ToneContext.Provider>
  );
}

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconTone?: Tone;
  /** Shown instead of the icon (e.g. a step number). */
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Shows a chevron and makes the row a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'checkbox' | 'switch';
  accessibilityState?: { checked?: boolean };
};

/** The rounded "pill row" used for lists inside bento cards. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'surface',
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
}: ListRowProps) {
  const t = useTheme();
  const content = (
    <ToneContext.Provider value="alt">
      {leading ?? (icon ? <IconCircle name={icon} tone={iconTone} /> : null)}
      <View style={[styles.flex, { gap: 2 }]}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Icon name="chevron-right" /> : null)}
    </ToneContext.Provider>
  );
  const rowStyle = [styles.listRow, { backgroundColor: t.colors.surfaceAlt, gap: t.spacing.md }];
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel} style={rowStyle}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      accessibilityState={accessibilityState}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.85 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/** Number in a small circle, for ordered lists and steppers. */
export function NumberDot({ n, tone = 'surface', size = 36 }: { n: number | string; tone?: Tone; size?: number }) {
  const t = useTheme();
  return (
    <ToneContext.Provider value={tone}>
      <View
        style={[
          styles.iconCircle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: toneBackground(t, tone) },
        ]}
      >
        <AppText variant="caption" style={styles.tabular}>
          {n}
        </AppText>
      </View>
    </ToneContext.Provider>
  );
}

/** Label + big number tile, for summaries and before/after. */
export function StatTile({
  label,
  value,
  caption,
  tone = 'surface',
  children,
}: {
  label: string;
  value: string;
  caption?: string;
  tone?: Tone;
  children?: ReactNode;
}) {
  return (
    <Card tone={tone} style={styles.flex}>
      <Eyebrow>{label}</Eyebrow>
      <AppText variant="metric" accessibilityLabel={`${label}: ${value}`}>
        {value}
      </AppText>
      {caption ? (
        <AppText variant="caption" color="textMuted">
          {caption}
        </AppText>
      ) : null}
      {children}
    </Card>
  );
}

export function Row({ children, gap = 'sm', style }: { children: ReactNode; gap?: 'xs' | 'sm' | 'md'; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.row, { gap: t.spacing[gap] }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'], fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH },
  headerSpacer: { width: MIN_TOUCH },
  headerRight: { flexDirection: 'row', alignItems: 'center', minWidth: MIN_TOUCH, justifyContent: 'flex-end' },
  iconCircle: { alignItems: 'center', justifyContent: 'center' },
  iconButton: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH + 8,
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
