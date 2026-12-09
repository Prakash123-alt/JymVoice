/**
 * @jest-environment node
 */
import { migrate, SCHEMA_VERSION } from '../migrations';
import {
  createSession,
  deleteAllRows,
  finishSession,
  getAllSettings,
  getFirstBaseline,
  getMetrics,
  getSetting,
  insertRecording,
  listCompletedDates,
  listRecordings,
  listRecordingsForSession,
  setSetting,
  SETTING_KEYS,
  upsertMetrics,
} from '../repositories';
import type { Db } from '../types';
import { createTestDb } from '../testing/nodeSqliteDb';

let db: Db & { close: () => void };

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(() => db.close());

describe('migrations', () => {
  it('migrates a fresh database to the latest version', async () => {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(row?.user_version).toBe(SCHEMA_VERSION);
  });

  it('is idempotent', async () => {
    await expect(migrate(db)).resolves.toBe(SCHEMA_VERSION);
  });

  it('refuses a database from a newer app version', async () => {
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer/);
  });

  it('enforces CHECK constraints on enums', async () => {
    await expect(
      db.runAsync("INSERT INTO sessions (mode, status, local_date, started_at) VALUES ('bogus', 'in_progress', '2026-01-01', 0)", []),
    ).rejects.toThrow();
  });
});

describe('settings', () => {
  it('upserts and reads values', async () => {
    expect(await getSetting(db, SETTING_KEYS.onboardingDone)).toBeNull();
    await setSetting(db, SETTING_KEYS.onboardingDone, '1');
    await setSetting(db, SETTING_KEYS.onboardingDone, '0');
    expect(await getSetting(db, SETTING_KEYS.onboardingDone)).toBe('0');
    expect(await getAllSettings(db)).toEqual({ onboarding_done: '0' });
  });
});

describe('sessions and recordings', () => {
  it('stores the local date of a session and lists completed days, deduplicated', async () => {
    const a = await createSession(db, 'full', new Date(2026, 11, 7, 23, 30));
    const b = await createSession(db, 'quick', new Date(2026, 11, 7, 8, 0));
    const c = await createSession(db, 'full', new Date(2026, 11, 8, 9, 0));
    await createSession(db, 'full', new Date(2026, 11, 9, 9, 0)); // never finished
    expect(a.localDate).toBe('2026-12-07');
    expect(a.status).toBe('in_progress');
    for (const s of [a, b, c]) await finishSession(db, s.id, 'completed');
    expect(await listCompletedDates(db)).toEqual(['2026-12-08', '2026-12-07']);
  });

  it('links recordings to sessions and finds the Day 1 baseline', async () => {
    const s1 = await createSession(db, 'full');
    await insertRecording(db, { sessionId: s1.id, kind: 'baseline', fileName: 'b1.m4a', durationMs: 9000.4, createdAt: 100 });
    await insertRecording(db, { sessionId: s1.id, kind: 'proof', fileName: 'p1.m4a', durationMs: 8000, createdAt: 200 });
    const s2 = await createSession(db, 'full');
    await insertRecording(db, { sessionId: s2.id, kind: 'baseline', fileName: 'b2.m4a', durationMs: 9500, createdAt: 300 });

    const recs = await listRecordingsForSession(db, s1.id);
    expect(recs.map((r) => r.kind)).toEqual(['baseline', 'proof']);
    expect(recs[0]?.durationMs).toBe(9000);
    expect((await getFirstBaseline(db))?.fileName).toBe('b1.m4a');
    expect((await listRecordings(db, 'baseline')).map((r) => r.fileName)).toEqual(['b2.m4a', 'b1.m4a']);
  });

  it('cascades deletes from sessions to recordings and metrics', async () => {
    const s = await createSession(db, 'full');
    const r = await insertRecording(db, { sessionId: s.id, kind: 'baseline', fileName: 'x.m4a', durationMs: 5000 });
    await upsertMetrics(db, r.id, { wpm: 150 });
    await db.runAsync('DELETE FROM sessions WHERE id = ?', [s.id]);
    expect(await listRecordings(db)).toHaveLength(0);
    expect(await getMetrics(db, r.id)).toHaveLength(0);
  });
});

describe('metrics', () => {
  it('upserts values per recording and skips non-finite numbers', async () => {
    const s = await createSession(db, 'full');
    const r = await insertRecording(db, { sessionId: s.id, kind: 'proof', fileName: 'm.m4a', durationMs: 5000 });
    await upsertMetrics(db, r.id, { wpm: 170, dropoff_db: Number.NaN });
    await upsertMetrics(db, r.id, { wpm: 150, pause_count: 2 });
    const metrics = await getMetrics(db, r.id);
    expect(Object.fromEntries(metrics.map((m) => [m.name, m.value]))).toEqual({ wpm: 150, pause_count: 2 });
  });
});

describe('deleteAllRows', () => {
  it('removes every user row', async () => {
    await setSetting(db, SETTING_KEYS.onboardingDone, '1');
    const s = await createSession(db, 'full');
    await insertRecording(db, { sessionId: s.id, kind: 'baseline', fileName: 'z.m4a', durationMs: 5000 });
    await deleteAllRows(db);
    expect(await getAllSettings(db)).toEqual({});
    expect(await listRecordings(db)).toHaveLength(0);
    expect(await listCompletedDates(db)).toHaveLength(0);
  });
});
