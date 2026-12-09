import { toLocalDateKey } from '@/lib/dates';

import type {
  Db,
  Metric,
  MetricName,
  Recording,
  RecordingKind,
  Session,
  SessionStatus,
  WorkoutMode,
} from './types';

// ---------------------------------------------------------------------------
// Row mapping (snake_case SQL -> camelCase domain)
// ---------------------------------------------------------------------------

type SessionRow = {
  id: number;
  mode: WorkoutMode;
  status: SessionStatus;
  local_date: string;
  started_at: number;
  completed_at: number | null;
};

type RecordingRow = {
  id: number;
  session_id: number | null;
  kind: RecordingKind;
  file_name: string;
  duration_ms: number;
  created_at: number;
};

const toSession = (r: SessionRow): Session => ({
  id: r.id,
  mode: r.mode,
  status: r.status,
  localDate: r.local_date,
  startedAt: r.started_at,
  completedAt: r.completed_at,
});

const toRecording = (r: RecordingRow): Recording => ({
  id: r.id,
  sessionId: r.session_id,
  kind: r.kind,
  fileName: r.file_name,
  durationMs: r.duration_ms,
  createdAt: r.created_at,
});

// ---------------------------------------------------------------------------
// Settings (string key/value)
// ---------------------------------------------------------------------------

export const SETTING_KEYS = {
  onboardingDone: 'onboarding_done',
  reminderTime: 'reminder_time', // "HH:MM", Phase 5
  analyticsEnabled: 'analytics_enabled', // "1" | "0", default off
  language: 'language', // "en" | "hi" | "te"
  coachProfile: 'coach_profile', // CoachProfile JSON
  readAloud: 'read_aloud', // '1' or '0'
  themeMode: 'theme_mode', // 'system' | 'light' | 'dark'
} as const;
export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

export async function getSetting(db: Db, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: Db, key: SettingKey, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function getAllSettings(db: Db): Promise<Partial<Record<SettingKey, string>>> {
  const rows = await db.getAllAsync<{ key: SettingKey; value: string }>('SELECT key, value FROM settings', []);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function createSession(db: Db, mode: WorkoutMode, now: Date = new Date()): Promise<Session> {
  const { lastInsertRowId } = await db.runAsync(
    "INSERT INTO sessions (mode, status, local_date, started_at) VALUES (?, 'in_progress', ?, ?)",
    [mode, toLocalDateKey(now), now.getTime()],
  );
  const session = await getSession(db, lastInsertRowId);
  if (!session) throw new Error('Failed to create session');
  return session;
}

export async function getSession(db: Db, id: number): Promise<Session | null> {
  const row = await db.getFirstAsync<SessionRow>('SELECT * FROM sessions WHERE id = ?', [id]);
  return row ? toSession(row) : null;
}

export async function finishSession(
  db: Db,
  id: number,
  status: Exclude<SessionStatus, 'in_progress'>,
  now: Date = new Date(),
): Promise<void> {
  await db.runAsync('UPDATE sessions SET status = ?, completed_at = ? WHERE id = ?', [status, now.getTime(), id]);
}

export async function listSessions(db: Db, limit = 60): Promise<Session[]> {
  const rows = await db.getAllAsync<SessionRow>('SELECT * FROM sessions ORDER BY started_at DESC LIMIT ?', [limit]);
  return rows.map(toSession);
}

/** Distinct local dates with at least one completed session, newest first. */
export async function listCompletedDates(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>(
    "SELECT DISTINCT local_date FROM sessions WHERE status = 'completed' ORDER BY local_date DESC",
    [],
  );
  return rows.map((r) => r.local_date);
}

// ---------------------------------------------------------------------------
// Recordings
// ---------------------------------------------------------------------------

export type NewRecording = Omit<Recording, 'id' | 'createdAt'> & { createdAt?: number };

export async function insertRecording(db: Db, rec: NewRecording): Promise<Recording> {
  const createdAt = rec.createdAt ?? Date.now();
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO recordings (session_id, kind, file_name, duration_ms, created_at) VALUES (?, ?, ?, ?, ?)',
    [rec.sessionId, rec.kind, rec.fileName, Math.round(rec.durationMs), createdAt],
  );
  return { ...rec, id: lastInsertRowId, durationMs: Math.round(rec.durationMs), createdAt };
}

export async function getRecording(db: Db, id: number): Promise<Recording | null> {
  const row = await db.getFirstAsync<RecordingRow>('SELECT * FROM recordings WHERE id = ?', [id]);
  return row ? toRecording(row) : null;
}

export async function listRecordingsForSession(db: Db, sessionId: number): Promise<Recording[]> {
  const rows = await db.getAllAsync<RecordingRow>(
    'SELECT * FROM recordings WHERE session_id = ? ORDER BY created_at ASC',
    [sessionId],
  );
  return rows.map(toRecording);
}

export async function listRecordings(db: Db, kind?: RecordingKind, limit = 100): Promise<Recording[]> {
  const rows = kind
    ? await db.getAllAsync<RecordingRow>(
        'SELECT * FROM recordings WHERE kind = ? ORDER BY created_at DESC LIMIT ?',
        [kind, limit],
      )
    : await db.getAllAsync<RecordingRow>('SELECT * FROM recordings ORDER BY created_at DESC LIMIT ?', [limit]);
  return rows.map(toRecording);
}

/** The very first baseline ever recorded ("Day 1"). */
export async function getFirstBaseline(db: Db): Promise<Recording | null> {
  const row = await db.getFirstAsync<RecordingRow>(
    "SELECT * FROM recordings WHERE kind = 'baseline' ORDER BY created_at ASC LIMIT 1",
    [],
  );
  return row ? toRecording(row) : null;
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

export async function upsertMetrics(db: Db, recordingId: number, values: Partial<Record<MetricName, number>>) {
  const entries = Object.entries(values).filter((e): e is [MetricName, number] => Number.isFinite(e[1]));
  if (entries.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const [name, value] of entries) {
      await db.runAsync(
        'INSERT INTO metrics (recording_id, name, value) VALUES (?, ?, ?) ' +
          'ON CONFLICT (recording_id, name) DO UPDATE SET value = excluded.value',
        [recordingId, name, value],
      );
    }
  });
}

export async function getMetrics(db: Db, recordingId: number): Promise<Metric[]> {
  const rows = await db.getAllAsync<{ recording_id: number; name: MetricName; value: number }>(
    'SELECT recording_id, name, value FROM metrics WHERE recording_id = ?',
    [recordingId],
  );
  return rows.map((r) => ({ recordingId: r.recording_id, name: r.name, value: r.value }));
}

// ---------------------------------------------------------------------------
// Danger zone
// ---------------------------------------------------------------------------

/** Deletes every user row. Recording files are removed separately by the caller. */
export async function deleteAllRows(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      'DELETE FROM exercise_feedback; DELETE FROM coach_sessions; ' +
        'DELETE FROM talk_checks; DELETE FROM metrics; DELETE FROM recordings; DELETE FROM sessions; DELETE FROM settings;',
    );
  });
}
