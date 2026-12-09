/**
 * Minimal async database surface the app depends on. expo-sqlite's
 * `SQLiteDatabase` satisfies it structurally; tests use a node:sqlite adapter.
 */
export type SqlParam = string | number | null;

export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type WorkoutMode = 'full' | 'quick';
export type SessionStatus = 'in_progress' | 'completed' | 'abandoned';
export type RecordingKind = 'baseline' | 'proof' | 'drill';

/**
 * Every metric the app may persist. Units are encoded in the name so a stored
 * value is never ambiguous. Populated from Phase 2 onwards.
 */
export const METRIC_NAMES = [
  'f0_median_hz',
  'pitch_std_semitones',
  'loudness_mean_dbfs',
  'dropoff_db',
  'wpm',
  'pause_count',
  'pause_total_ms',
  'filler_count',
  'speaking_ms',
] as const;
export type MetricName = (typeof METRIC_NAMES)[number];

export type Session = {
  id: number;
  mode: WorkoutMode;
  status: SessionStatus;
  /** YYYY-MM-DD in the user's local timezone at start time (used for streaks). */
  localDate: string;
  startedAt: number;
  completedAt: number | null;
};

export type Recording = {
  id: number;
  sessionId: number | null;
  kind: RecordingKind;
  /** File name relative to the recordings directory (absolute paths change across iOS app updates). */
  fileName: string;
  durationMs: number;
  createdAt: number;
};

export type Metric = {
  recordingId: number;
  name: MetricName;
  value: number;
};
