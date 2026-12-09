/**
 * Design tokens. Two palettes (light/dark) with identical keys so every
 * component can be theme-agnostic. Contrast of `text` and `textMuted` against
 * `background`/`surface` meets WCAG AA (4.5:1) in both palettes.
 */
export const palettes = {
  light: {
    background: '#F7F7F5',
    surface: '#FFFFFF',
    surfaceAlt: '#EEEEEA',
    border: '#DDDDD6',
    text: '#16181D',
    textMuted: '#5A5F6B',
    primary: '#2F5BD3',
    onPrimary: '#FFFFFF',
    accent: '#0E8A6E',
    danger: '#C2362B',
    onDanger: '#FFFFFF',
    recording: '#D93B30',
  },
  dark: {
    background: '#0F1115',
    surface: '#181B21',
    surfaceAlt: '#22262E',
    border: '#2E333D',
    text: '#F1F2F4',
    textMuted: '#A4AAB6',
    primary: '#7C9BFF',
    onPrimary: '#0F1115',
    accent: '#3FC7A2',
    danger: '#FF7A6E',
    onDanger: '#0F1115',
    recording: '#FF6B5E',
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
  display: { fontFamily, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  title: { fontFamily, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontFamily, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontFamily, fontSize: 16, lineHeight: 22, fontWeight: '400' },
  caption: { fontFamily, fontSize: 13, lineHeight: 18, fontWeight: '400' },
  metric: { fontFamily, fontSize: 28, lineHeight: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Minimum touch target (Android 48dp, iOS 44pt) — use the larger. */
export const MIN_TOUCH = 48;
