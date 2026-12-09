import { create } from 'zustand';

/** Ensures only one recording plays at a time (A/B comparison). */
type PlaybackState = {
  activeId: string | null;
  setActive: (id: string | null) => void;
};

export const usePlaybackStore = create<PlaybackState>((set) => ({
  activeId: null,
  setActive: (activeId) => set({ activeId }),
}));
