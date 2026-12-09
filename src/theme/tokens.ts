/**
 * Design tokens (VoiceGym "bento" design system). Two palettes (light/dark)
 * with identical keys so every component can be theme-agnostic. Every
 * `onX` colour meets WCAG AA (4.5:1) against `x` in both palettes, and `text` /
 * `textMuted` meet it against `background`, `surface` and `surfaceAlt`.
 *
 * Roles: `primary` is the jet-black (light) / lime (dark) pill action;
 * `primaryContainer` is the lime highlight; `secondaryContainer` is the
 * periwinkle scene card; `secondary` is the periwinkle accent for meters.
 */
export const palettes = {
  light: {
    background: '#E6E8EC',
    surface: '#FFFFFF',
    surfaceAlt: '#F4F5F7',
    surfaceContainer: '#ECEEF2',
    border: '#D8DCE3',
    outline: '#6B7280',
    text: '#111315',
    textMuted: '#5E6470',
    primary: '#111315',
    onPrimary: '#FFFFFF',
    primaryContainer: '#D9FF00',
    onPrimaryContainer: '#111315',
    secondary: '#3B66D9',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#9CB9FF',
    onSecondaryContainer: '#111315',
    accent: '#3B66D9',
    danger: '#BA1A1A',
    onDanger: '#FFFFFF',
    dangerContainer: '#FFDAD6',
    onDangerContainer: '#410002',
    success: '#15803D',
    onSuccess: '#FFFFFF',
    warning: '#B45309',
    onWarning: '#FFFFFF',
    recording: '#DC2626',
    onRecording: '#FFFFFF',
  },
  dark: {
    background: '#111315',
    surface: '#1A1D21',
    surfaceAlt: '#23272D',
    surfaceContainer: '#2C3138',
    border: '#2E333B',
    outline: '#8B929E',
    text: '#F4F5F7',
    textMuted: '#9CA3AF',
    primary: '#D9FF00',
    onPrimary: '#111315',
    primaryContainer: '#262D0A',
    onPrimaryContainer: '#D9FF00',
    secondary: '#9CB9FF',
    onSecondary: '#0B132B',
    secondaryContainer: '#1E2B4D',
    onSecondaryContainer: '#DCE6FF',
    accent: '#9CB9FF',
    danger: '#FFB4AB',
    onDanger: '#690005',
    dangerContainer: '#93000A',
    onDangerContainer: '#FFDAD6',
    success: '#4ADE80',
    onSuccess: '#052E16',
    warning: '#FBBF24',
    onWarning: '#451A03',
    recording: '#DC2626',
    onRecording: '#FFFFFF',
  },
} as const;

export type ColorName = keyof (typeof palettes)['light'];
export type Palette = Record<ColorName, string>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
} as const;

export const fontFamily = 'Inter';

export const typography = {
  display: { fontFamily, fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  title: { fontFamily, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontFamily, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontFamily, fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontFamily, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  caption: { fontFamily, fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0.1 },
  label: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  metric: { fontFamily, fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  timer: { fontFamily, fontSize: 48, lineHeight: 56, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Minimum touch target (Android 48dp, iOS 44pt) — use the larger. */
export const MIN_TOUCH = 48;
/** Larger targets for the live session, used at arm's length. */
export const LARGE_TOUCH = 56;

export const motion = {
  stateChange: 120,
  surfaceEnter: 240,
  recordingPulse: 1400,
} as const;

export type ThemeMode = 'system' | 'light' | 'dark';
