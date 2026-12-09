import { create } from 'zustand';

import type { CoachProfile } from '@/coach/types';
import { getAllSettings, setSetting, SETTING_KEYS } from '@/db/repositories';
import type { Db } from '@/db/types';
import { isLang, type Lang } from '@/i18n';
import type { ThemeMode } from '@/theme/tokens';

type SettingsState = {
  hydrated: boolean;
  onboardingDone: boolean;
  language: Lang;
  /** Null until the user has set up the coach. */
  profile: CoachProfile | null;
  /** Speak instructions with the phone's text-to-speech. */
  readAloud: boolean;
  /** "HH:MM" daily reminder, or null when off. */
  reminderTime: string | null;
  /** Follow the phone's appearance, or force light / dark. */
  themeMode: ThemeMode;
  hydrate: (db: Db) => Promise<void>;
  completeOnboarding: (db: Db) => Promise<void>;
  setLanguage: (db: Db, language: Lang) => Promise<void>;
  saveProfile: (db: Db, profile: CoachProfile) => Promise<void>;
  setReadAloud: (db: Db, on: boolean) => Promise<void>;
  setReminderTime: (db: Db, hhmm: string | null) => Promise<void>;
  setThemeMode: (db: Db, mode: ThemeMode) => Promise<void>;
  /** Back to first-launch state (after "delete all data"). */
  resetLocal: () => void;
};

function parseProfile(json: string | undefined): CoachProfile | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as CoachProfile;
  } catch {
    return null;
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  onboardingDone: false,
  language: 'en',
  profile: null,
  readAloud: false,
  reminderTime: null,
  themeMode: 'system',
  hydrate: async (db) => {
    const s = await getAllSettings(db);
    const language = s[SETTING_KEYS.language];
    const themeMode = s[SETTING_KEYS.themeMode];
    set({
      hydrated: true,
      onboardingDone: s[SETTING_KEYS.onboardingDone] === '1',
      language: isLang(language) ? language : 'en',
      profile: parseProfile(s[SETTING_KEYS.coachProfile]),
      readAloud: s[SETTING_KEYS.readAloud] === '1',
      reminderTime: s[SETTING_KEYS.reminderTime] || null,
      themeMode: themeMode === 'light' || themeMode === 'dark' ? themeMode : 'system',
    });
  },
  completeOnboarding: async (db) => {
    set({ onboardingDone: true });
    await setSetting(db, SETTING_KEYS.onboardingDone, '1');
  },
  setLanguage: async (db, language) => {
    const profile = get().profile;
    const nextProfile = profile ? { ...profile, language } : null;
    set({ language, profile: nextProfile });
    await setSetting(db, SETTING_KEYS.language, language);
    if (nextProfile) await setSetting(db, SETTING_KEYS.coachProfile, JSON.stringify(nextProfile));
  },
  saveProfile: async (db, profile) => {
    set({ profile, language: profile.language });
    await setSetting(db, SETTING_KEYS.coachProfile, JSON.stringify(profile));
    await setSetting(db, SETTING_KEYS.language, profile.language);
  },
  setReadAloud: async (db, on) => {
    set({ readAloud: on });
    await setSetting(db, SETTING_KEYS.readAloud, on ? '1' : '0');
  },
  setReminderTime: async (db, hhmm) => {
    set({ reminderTime: hhmm });
    await setSetting(db, SETTING_KEYS.reminderTime, hhmm ?? '');
  },
  setThemeMode: async (db, mode) => {
    set({ themeMode: mode });
    await setSetting(db, SETTING_KEYS.themeMode, mode);
  },
  resetLocal: () =>
    set({ onboardingDone: false, profile: null, language: 'en', readAloud: false, reminderTime: null, themeMode: 'system' }),
}));
