import { create } from 'zustand';

import type { CoachProfile } from '@/coach/types';
import { getAllSettings, setSetting, SETTING_KEYS } from '@/db/repositories';
import type { Db } from '@/db/types';
import { isLang, type Lang } from '@/i18n';

type SettingsState = {
  hydrated: boolean;
  onboardingDone: boolean;
  language: Lang;
  /** Null until the user has set up the coach. */
  profile: CoachProfile | null;
  hydrate: (db: Db) => Promise<void>;
  completeOnboarding: (db: Db) => Promise<void>;
  setLanguage: (db: Db, language: Lang) => Promise<void>;
  saveProfile: (db: Db, profile: CoachProfile) => Promise<void>;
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
  hydrate: async (db) => {
    const s = await getAllSettings(db);
    const language = s[SETTING_KEYS.language];
    set({
      hydrated: true,
      onboardingDone: s[SETTING_KEYS.onboardingDone] === '1',
      language: isLang(language) ? language : 'en',
      profile: parseProfile(s[SETTING_KEYS.coachProfile]),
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
  resetLocal: () => set({ onboardingDone: false, profile: null, language: 'en' }),
}));
