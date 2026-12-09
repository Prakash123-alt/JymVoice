import type { SaNote } from '@/audio-metrics/drone';
import type { Lang } from '@/i18n';

export type Goal = 'singing' | 'speaking' | 'acting' | 'voice_health' | 'general';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Equipment = 'straw' | 'glass_of_water' | 'mirror';
/** Conditions that rule out breath-hold work (BR4). */
export type HealthFlag = 'pregnancy' | 'heart' | 'blood_pressure' | 'lung' | 'dizziness';

export const GOALS: readonly Goal[] = ['singing', 'speaking', 'acting', 'voice_health', 'general'];
export const LEVELS: readonly Level[] = ['beginner', 'intermediate', 'advanced'];
export const EQUIPMENT: readonly Equipment[] = ['straw', 'glass_of_water', 'mirror'];
export const HEALTH_FLAGS: readonly HealthFlag[] = ['pregnancy', 'heart', 'blood_pressure', 'lung', 'dizziness'];
export const SESSION_MINUTES = [5, 10, 15, 20] as const;

export type CoachProfile = {
  name: string;
  goal: Goal;
  level: Level;
  /** Free text, e.g. "A2–E4" or "low to mid". */
  voiceRange: string;
  language: Lang;
  /** Default session length. */
  minutes: number;
  equipment: Equipment[];
  healthFlags: HealthFlag[];
  healthNotes: string;
  /** Anchor pitch work to Sa with a tanpura/shruti drone (Indian classical / light music). */
  useSaDrone: boolean;
  /** The user's Sa for the tanpura drone (C3 … B3). Older profiles may not have it. */
  saNote?: SaNote;
  /** Song phrase or spoken line used in the transfer step. Empty = a default line. */
  transferLine: string;
};

export type Intensity = 'GENTLE' | 'NORMAL' | 'CHALLENGE';
export type BodyFeel = 'tense' | 'normal' | 'energised';

/** Symptoms that stop the session and point to a doctor. */
export type RedFlag = 'pain' | 'burning' | 'lump' | 'voice_loss' | 'blood' | 'hoarse_long';
export const RED_FLAGS: readonly RedFlag[] = ['pain', 'burning', 'lump', 'voice_loss', 'blood', 'hoarse_long'];

export type CheckIn = {
  /** 1 = tired/hoarse … 5 = fresh */
  voiceScore: 1 | 2 | 3 | 4 | 5;
  body: BodyFeel;
  redFlags: RedFlag[];
  /** Feeling dizzy or light-headed right now: no breath work today. */
  dizzy: boolean;
  /** Show, class, long meeting later today. */
  heavyUseToday: boolean;
  minutes: number;
};

export type BlockName = 'body' | 'breath' | 'resonance' | 'range' | 'transfer' | 'cool_down';
export const BLOCK_ORDER: readonly BlockName[] = ['body', 'breath', 'resonance', 'range', 'transfer', 'cool_down'];

export type ExerciseId =
  | 'B1' | 'B2' | 'B3'
  | 'BR1' | 'BR2' | 'BR3' | 'BR4'
  | 'R1' | 'R2' | 'R3' | 'R4' | 'R5'
  | 'RA1' | 'RA2'
  | 'T1'
  | 'C1' | 'C2';

export type PlanEquipment = 'straw' | 'glass_of_water' | 'none';

/** Matches the coach's session-plan JSON schema. Text is already in the user's language. */
export type PlannedExercise = {
  id: ExerciseId;
  name: string;
  duration_seconds: number;
  reps: number | null;
  why: string;
  steps: string[];
  sensory_cue: string;
  watch_out_for: string[];
  equipment: PlanEquipment[];
  /** App extension: the one quick question asked after the exercise. */
  feedback_question: string;
};

export type PlanBlock = {
  block: BlockName;
  exercises: PlannedExercise[];
};

export type SessionPlan = {
  session_id: string;
  date: string;
  intensity: Intensity;
  total_minutes: number;
  check_in_summary: string;
  blocks: PlanBlock[];
  feedback_questions: string[];
  safety_note: string;
  next_session_hint: string;
};

export type FeedbackAnswer = 'yes' | 'mostly' | 'no';

export type FeedbackEntry = {
  exerciseId: ExerciseId;
  answer: FeedbackAnswer;
  /** Epoch ms; entries are replayed in this order. */
  createdAt: number;
};

/** One past session, for rotation and "week 1" checks. */
export type HistoryEntry = {
  date: string;
  exerciseIds: ExerciseId[];
};
