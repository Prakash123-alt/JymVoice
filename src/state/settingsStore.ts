import { create } from 'zustand';

import { getAllSettings, setSetting, SETTING_KEYS } from '@/db/repositories';
import type { Db } from '@/db/types';

type SettingsState = {
  hydrated: boolean;
  onboardingDone: boolean;
  hydrate: (db: Db) => Promise<void>;
  completeOnboarding: (db: Db) => Promise<void>;
  /** Back to first-launch state (after "delete all data"). */
  resetLocal: () => void;
};

export const useSettingsStore = create<SettingsState>((set) => ({
  hydrated: false,
  onboardingDone: false,
  hydrate: async (db) => {
    const s = await getAllSettings(db);
    set({ hydrated: true, onboardingDone: s[SETTING_KEYS.onboardingDone] === '1' });
  },
  completeOnboarding: async (db) => {
    set({ onboardingDone: true });
    await setSetting(db, SETTING_KEYS.onboardingDone, '1');
  },
  resetLocal: () => set({ onboardingDone: false }),
}));
