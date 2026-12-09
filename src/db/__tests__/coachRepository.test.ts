/**
 * @jest-environment node
 */
import { buildSession, computeProgress } from '@/coach/engine';
import type { CheckIn, CoachProfile, SessionPlan } from '@/coach/types';

import {
  finishCoachSession,
  getCoachSession,
  insertCoachSession,
  listCoachHistory,
  listFeedback,
  listFeedbackForSession,
  listMeasurements,
  saveFeedback,
} from '../coachRepository';
import { migrate } from '../migrations';
import { deleteAllRows } from '../repositories';
import { createTestDb } from '../testing/nodeSqliteDb';
import type { Db } from '../types';

let db: Db & { close: () => void };

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

afterEach(() => db.close());

const profile: CoachProfile = {
  name: '',
  goal: 'singing',
  level: 'beginner',
  voiceRange: '',
  language: 'te',
  minutes: 10,
  equipment: ['straw'],
  healthFlags: [],
  healthNotes: '',
  useSaDrone: true,
  transferLine: '',
};
const checkIn: CheckIn = { voiceScore: 3, body: 'normal', redFlags: [], dizzy: false, heavyUseToday: false, minutes: 10 };

function makePlan(id: string, date: string): SessionPlan {
  const r = buildSession({ profile, checkIn, history: [], feedback: [], date, sessionId: id });
  if (r.kind !== 'plan') throw new Error('expected plan');
  return r.plan;
}

it('stores and reloads a plan, including non-Latin text', async () => {
  const plan = makePlan('a', '2026-12-09');
  await insertCoachSession(db, plan, checkIn);
  const s = await getCoachSession(db, 'a');
  expect(s?.status).toBe('in_progress');
  expect(s?.plan).toEqual(plan);
  expect(s?.checkIn).toEqual(checkIn);
});

it('feedback is one answer per exercise per session, and drives progression', async () => {
  for (const [i, id] of ['a', 'b', 'c'].entries()) {
    await insertCoachSession(db, makePlan(id, `2026-12-0${i + 1}`), checkIn);
    await saveFeedback(db, id, 'BR1', 'no', new Date(1000 + i));
    await saveFeedback(db, id, 'BR1', 'yes', new Date(1000 + i)); // corrected answer replaces the first
  }
  expect((await listFeedbackForSession(db, 'a')).get('BR1')).toBe('yes');
  const progress = computeProgress(await listFeedback(db));
  expect(progress.get('BR1')).toEqual({ level: 1, easyStreak: 0 });
});

it('history skips sessions stopped for safety', async () => {
  await insertCoachSession(db, makePlan('a', '2026-12-01'), checkIn);
  await finishCoachSession(db, 'a', 'completed');
  await insertCoachSession(db, makePlan('b', '2026-12-02'), checkIn);
  await finishCoachSession(db, 'b', 'stopped');
  const history = await listCoachHistory(db);
  expect(history.map((h) => h.date)).toEqual(['2026-12-01']);
  expect(history[0]?.exerciseIds).toContain('BR1');
});

it('delete-all removes coach data too', async () => {
  await insertCoachSession(db, makePlan('a', '2026-12-01'), checkIn);
  await saveFeedback(db, 'a', 'BR1', 'yes');
  await deleteAllRows(db);
  expect(await listCoachHistory(db)).toEqual([]);
  expect(await listFeedback(db)).toEqual([]);
});

it('stores an optional microphone measurement with the answer', async () => {
  await insertCoachSession(db, makePlan('a', '2026-12-01'), checkIn);
  const summary = {
    soundSeconds: 12,
    meanDb: -24,
    evenness: 82,
    pitchStdSemitones: null,
    medianHz: null,
    lowestHz: null,
    highestHz: null,
    rangeSemitones: null,
  };
  await saveFeedback(db, 'a', 'BR2', 'yes', new Date(5), summary);
  await saveFeedback(db, 'a', 'BR2', 'mostly', new Date(6)); // changing the answer keeps the measurement
  const m = await listMeasurements(db, 'BR2');
  expect(m).toHaveLength(1);
  expect(m[0]?.summary.evenness).toBe(82);
  expect((await listFeedbackForSession(db, 'a')).get('BR2')).toBe('mostly');
});
