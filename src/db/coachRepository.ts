import type { TakeSummary } from '@/audio-metrics';
import { planExerciseIds } from '@/coach/engine';
import type {
  CheckIn,
  ExerciseId,
  FeedbackAnswer,
  FeedbackEntry,
  HistoryEntry,
  Intensity,
  SessionPlan,
} from '@/coach/types';

import type { Db } from './types';

export type CoachSessionStatus = 'in_progress' | 'completed' | 'abandoned' | 'stopped';

export type CoachSession = {
  id: string;
  localDate: string;
  intensity: Intensity;
  status: CoachSessionStatus;
  checkIn: CheckIn;
  plan: SessionPlan;
  startedAt: number;
  completedAt: number | null;
};

type Row = {
  id: string;
  local_date: string;
  intensity: Intensity;
  status: CoachSessionStatus;
  check_in_json: string;
  plan_json: string;
  started_at: number;
  completed_at: number | null;
};

const toSession = (r: Row): CoachSession => ({
  id: r.id,
  localDate: r.local_date,
  intensity: r.intensity,
  status: r.status,
  checkIn: JSON.parse(r.check_in_json) as CheckIn,
  plan: JSON.parse(r.plan_json) as SessionPlan,
  startedAt: r.started_at,
  completedAt: r.completed_at,
});

/** Session ids are unique per device: date + time + a little randomness. */
export function newCoachSessionId(now: Date = new Date()): string {
  return `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function insertCoachSession(
  db: Db,
  plan: SessionPlan,
  checkIn: CheckIn,
  status: CoachSessionStatus = 'in_progress',
  now: Date = new Date(),
): Promise<void> {
  await db.runAsync(
    'INSERT INTO coach_sessions (id, local_date, intensity, status, check_in_json, plan_json, started_at, completed_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      plan.session_id,
      plan.date,
      plan.intensity,
      status,
      JSON.stringify(checkIn),
      JSON.stringify(plan),
      now.getTime(),
      status === 'in_progress' ? null : now.getTime(),
    ],
  );
}

/** Saves a plan change made mid-session (e.g. breath work dropped after dizziness). */
export async function updateCoachPlan(db: Db, plan: SessionPlan): Promise<void> {
  await db.runAsync('UPDATE coach_sessions SET plan_json = ? WHERE id = ?', [JSON.stringify(plan), plan.session_id]);
}

export async function finishCoachSession(
  db: Db,
  id: string,
  status: Exclude<CoachSessionStatus, 'in_progress'>,
  now: Date = new Date(),
): Promise<void> {
  await db.runAsync('UPDATE coach_sessions SET status = ?, completed_at = ? WHERE id = ?', [
    status,
    now.getTime(),
    id,
  ]);
}

export async function getCoachSession(db: Db, id: string): Promise<CoachSession | null> {
  const row = await db.getFirstAsync<Row>('SELECT * FROM coach_sessions WHERE id = ?', [id]);
  return row ? toSession(row) : null;
}

export async function listCoachSessions(db: Db, limit = 60): Promise<CoachSession[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM coach_sessions ORDER BY started_at DESC LIMIT ?', [limit]);
  return rows.map(toSession);
}

/**
 * Exercises actually done per session, for rotation and "first week" checks.
 * Sessions stopped for safety before any exercise don't count.
 */
export async function listCoachHistory(db: Db, limit = 30): Promise<HistoryEntry[]> {
  const sessions = await listCoachSessions(db, limit);
  return sessions
    .filter((s) => s.status !== 'stopped')
    .map((s) => ({ date: s.localDate, exerciseIds: planExerciseIds(s.plan) }));
}

/** Records (or corrects) the answer for one exercise in one session. */
export async function saveFeedback(
  db: Db,
  sessionId: string,
  exerciseId: ExerciseId,
  answer: FeedbackAnswer,
  now: Date = new Date(),
  metrics: TakeSummary | null = null,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO exercise_feedback (session_id, exercise_id, answer, created_at, metrics_json) VALUES (?, ?, ?, ?, ?) ' +
      'ON CONFLICT (session_id, exercise_id) DO UPDATE SET answer = excluded.answer, ' +
      'metrics_json = COALESCE(excluded.metrics_json, exercise_feedback.metrics_json)',
    [sessionId, exerciseId, answer, now.getTime(), metrics ? JSON.stringify(metrics) : null],
  );
}

export type Measurement = { createdAt: number; summary: TakeSummary };

/** Saved microphone measurements for one exercise, oldest first. */
export async function listMeasurements(db: Db, exerciseId: ExerciseId, limit = 20): Promise<Measurement[]> {
  const rows = await db.getAllAsync<{ created_at: number; metrics_json: string }>(
    'SELECT created_at, metrics_json FROM exercise_feedback WHERE exercise_id = ? AND metrics_json IS NOT NULL ' +
      'ORDER BY created_at DESC LIMIT ?',
    [exerciseId, limit],
  );
  return rows.reverse().map((r) => ({ createdAt: r.created_at, summary: JSON.parse(r.metrics_json) as TakeSummary }));
}

/** Completed coach sessions as (date, minutes), for the practice chart. */
export async function listCoachMinutes(db: Db): Promise<{ date: string; minutes: number }[]> {
  const sessions = await listCoachSessions(db, 200);
  return sessions
    .filter((s) => s.status === 'completed')
    .map((s) => ({ date: s.localDate, minutes: s.plan.total_minutes }));
}

export async function listFeedback(db: Db): Promise<FeedbackEntry[]> {
  const rows = await db.getAllAsync<{ exercise_id: ExerciseId; answer: FeedbackAnswer; created_at: number }>(
    'SELECT exercise_id, answer, created_at FROM exercise_feedback ORDER BY created_at ASC, id ASC',
    [],
  );
  return rows.map((r) => ({ exerciseId: r.exercise_id, answer: r.answer, createdAt: r.created_at }));
}

export async function listFeedbackForSession(db: Db, sessionId: string): Promise<Map<ExerciseId, FeedbackAnswer>> {
  const rows = await db.getAllAsync<{ exercise_id: ExerciseId; answer: FeedbackAnswer }>(
    'SELECT exercise_id, answer FROM exercise_feedback WHERE session_id = ?',
    [sessionId],
  );
  return new Map(rows.map((r) => [r.exercise_id, r.answer]));
}

/** Distinct local dates with a completed coach session, newest first. */
export async function listCoachCompletedDates(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>(
    "SELECT DISTINCT local_date FROM coach_sessions WHERE status = 'completed' ORDER BY local_date DESC",
    [],
  );
  return rows.map((r) => r.local_date);
}
