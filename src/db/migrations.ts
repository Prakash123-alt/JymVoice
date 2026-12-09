import type { Db } from './types';

/**
 * Ordered schema migrations. `MIGRATIONS[i]` upgrades the schema from
 * user_version i to i + 1. Never edit a shipped migration — append a new one.
 */
const MIGRATIONS: readonly string[] = [
  // v0 -> v1: initial schema
  `
  CREATE TABLE settings (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE TABLE sessions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    mode         TEXT    NOT NULL CHECK (mode IN ('full', 'quick')),
    status       TEXT    NOT NULL CHECK (status IN ('in_progress', 'completed', 'abandoned')),
    local_date   TEXT    NOT NULL,
    started_at   INTEGER NOT NULL,
    completed_at INTEGER
  );
  CREATE INDEX idx_sessions_local_date ON sessions (local_date);

  CREATE TABLE recordings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  INTEGER REFERENCES sessions (id) ON DELETE CASCADE,
    kind        TEXT    NOT NULL CHECK (kind IN ('baseline', 'proof', 'drill')),
    file_name   TEXT    NOT NULL UNIQUE,
    duration_ms INTEGER NOT NULL,
    created_at  INTEGER NOT NULL
  );
  CREATE INDEX idx_recordings_session ON recordings (session_id);
  CREATE INDEX idx_recordings_kind_created ON recordings (kind, created_at);

  CREATE TABLE metrics (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    recording_id INTEGER NOT NULL REFERENCES recordings (id) ON DELETE CASCADE,
    name         TEXT    NOT NULL,
    value        REAL    NOT NULL,
    UNIQUE (recording_id, name)
  );
  CREATE INDEX idx_metrics_name ON metrics (name, recording_id);
  `,

  // v1 -> v2: Voice Gym Coach (check-ins, generated plans, per-exercise answers)
  `
  CREATE TABLE coach_sessions (
    id            TEXT    PRIMARY KEY NOT NULL,
    local_date    TEXT    NOT NULL,
    intensity     TEXT    NOT NULL CHECK (intensity IN ('GENTLE', 'NORMAL', 'CHALLENGE')),
    status        TEXT    NOT NULL CHECK (status IN ('in_progress', 'completed', 'abandoned', 'stopped')),
    check_in_json TEXT    NOT NULL,
    plan_json     TEXT    NOT NULL,
    started_at    INTEGER NOT NULL,
    completed_at  INTEGER
  );
  CREATE INDEX idx_coach_sessions_date ON coach_sessions (local_date);

  CREATE TABLE exercise_feedback (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  TEXT    NOT NULL REFERENCES coach_sessions (id) ON DELETE CASCADE,
    exercise_id TEXT    NOT NULL,
    answer      TEXT    NOT NULL CHECK (answer IN ('yes', 'mostly', 'no')),
    created_at  INTEGER NOT NULL,
    UNIQUE (session_id, exercise_id)
  );
  CREATE INDEX idx_exercise_feedback_exercise ON exercise_feedback (exercise_id, created_at);
  `,

  // v2 -> v3: optional on-device voice measurement saved with each answer
  `
  ALTER TABLE exercise_feedback ADD COLUMN metrics_json TEXT;
  `,

  // v3 -> v4: free-talk speaking checks (speech-to-text; the audio itself is not kept)
  `
  CREATE TABLE talk_checks (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at      INTEGER NOT NULL,
    local_date      TEXT    NOT NULL,
    lang            TEXT    NOT NULL,
    topic           TEXT    NOT NULL,
    transcript      TEXT    NOT NULL,
    fillers_json    TEXT    NOT NULL,
    analysis_json   TEXT    NOT NULL
  );
  CREATE INDEX idx_talk_checks_created ON talk_checks (created_at);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Connection-level settings; must run on every open, not just on migrate. */
export async function configureConnection(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
}

export async function migrate(db: Db): Promise<number> {
  await configureConnection(db);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(`Database schema v${version} is newer than this app supports (v${SCHEMA_VERSION}).`);
  }
  while (version < SCHEMA_VERSION) {
    const sql = MIGRATIONS[version];
    if (sql === undefined) throw new Error(`Missing migration for v${version}`);
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
  return version;
}
