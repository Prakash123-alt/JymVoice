import { create } from 'zustand';

import type { WorkoutMode } from '@/db/types';

/**
 * Phase 1 flow: baseline → warm-up (placeholder until Phase 3) → proof.
 * Phase 3 expands `warmup` into the five timed steps.
 */
export type WorkoutStep = 'baseline' | 'warmup' | 'proof';

type WorkoutState = {
  mode: WorkoutMode;
  sessionId: number | null;
  step: WorkoutStep;
  begin: (mode: WorkoutMode) => void;
  setSession: (id: number) => void;
  goTo: (step: WorkoutStep) => void;
  clear: () => void;
};

export const useWorkoutStore = create<WorkoutState>((set) => ({
  mode: 'full',
  sessionId: null,
  step: 'baseline',
  begin: (mode) => set({ mode, sessionId: null, step: 'baseline' }),
  setSession: (sessionId) => set({ sessionId }),
  goTo: (step) => set({ step }),
  clear: () => set({ sessionId: null, step: 'baseline' }),
}));
