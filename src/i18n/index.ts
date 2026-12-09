import { UI, type UiKey } from './ui';

export const LANGUAGES = ['en', 'hi', 'te'] as const;
export type Lang = (typeof LANGUAGES)[number];

/** A piece of text in every supported language. */
export type L = Record<Lang, string>;

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  hi: 'हिन्दी',
  te: 'తెలుగు',
};

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/** Replaces `{name}` placeholders. Unknown placeholders are left as-is. */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function pick(text: L, lang: Lang, vars?: Record<string, string | number>): string {
  return fill(text[lang] || text.en, vars);
}

export type Translate = (key: UiKey, vars?: Record<string, string | number>) => string;

export function translator(lang: Lang): Translate {
  return (key, vars) => pick(UI[key], lang, vars);
}

export type { UiKey };
