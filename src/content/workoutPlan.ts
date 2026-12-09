import type { WorkoutMode } from '@/db/types';

export type ExerciseId = 'breath' | 'hum' | 'articulation' | 'phrases' | 'proof';

export type ExerciseStep = {
  id: ExerciseId;
  title: string;
  summary: string;
  seconds: number;
  usesMic: boolean;
};

const FULL: readonly ExerciseStep[] = [
  { id: 'breath', title: 'Breath', summary: 'Box breathing, 4-4-4', seconds: 60, usesMic: false },
  { id: 'hum', title: 'Hum', summary: 'Gentle humming and lip trills', seconds: 60, usesMic: true },
  { id: 'articulation', title: 'Articulation', summary: 'Vowel and consonant sequences', seconds: 60, usesMic: true },
  { id: 'phrases', title: 'Phrase drills', summary: 'Short phrases with pace and volume feedback', seconds: 60, usesMic: true },
  { id: 'proof', title: 'Proof', summary: 'Re-record and compare', seconds: 60, usesMic: true },
];

/** Quiet-friendly pre-meeting mode: breath, low hum, phrases — shortened; no loud drills. */
const QUICK: readonly ExerciseStep[] = [
  { id: 'breath', title: 'Breath', summary: 'Box breathing, 4-4-4', seconds: 40, usesMic: false },
  { id: 'hum', title: 'Quiet hum', summary: 'Low-volume humming', seconds: 40, usesMic: true },
  { id: 'phrases', title: 'Phrase drills', summary: 'Two short phrases at speaking volume', seconds: 40, usesMic: true },
  { id: 'proof', title: 'Proof', summary: 'Re-record and compare', seconds: 60, usesMic: true },
];

export function planFor(mode: WorkoutMode): readonly ExerciseStep[] {
  return mode === 'quick' ? QUICK : FULL;
}

export function totalSeconds(mode: WorkoutMode): number {
  return planFor(mode).reduce((sum, s) => sum + s.seconds, 0);
}
