import type { SpeechAnalysis } from '@/audio-metrics/speech';
import { analysisToMetrics, metricsToAnalysis } from '@/services/recordings';

import { migrate } from '../migrations';
import { createSession, deleteAllRows, getMetrics, insertRecording, upsertMetrics } from '../repositories';
import { insertTalkCheck, listTalkChecks, listTalkDates } from '../talkRepository';
import { createTestDb } from '../testing/nodeSqliteDb';
import type { Db } from '../types';

let db: Db & { close: () => void };
beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});
afterEach(() => db.close());

const analysis: SpeechAnalysis = {
  speakingSeconds: 52.4,
  wpm: 141,
  pauseCount: 9,
  pauseTotalMs: 5400,
  meanDb: -24.5,
  dropoffDb: -3.1,
  medianHz: 182,
  pitchStdSemitones: 2.4,
  fillerCount: 6,
};

it('stores and lists free-talk checks, newest first', async () => {
  await insertTalkCheck(db, { lang: 'en', topic: 'film', transcript: 'um hi', fillers: { um: 1 }, analysis }, new Date(2026, 11, 8));
  await insertTalkCheck(db, { lang: 'hi', topic: 'job', transcript: 'मतलब', fillers: { मतलब: 1 }, analysis }, new Date(2026, 11, 9));
  const list = await listTalkChecks(db);
  expect(list.map((c) => c.lang)).toEqual(['hi', 'en']);
  expect(list[1]?.analysis.wpm).toBe(141);
  expect(list[0]?.fillers).toEqual({ मतलब: 1 });
  expect((await listTalkDates(db)).sort()).toEqual(['2026-12-08', '2026-12-09']);
});

it('delete-all removes talk checks', async () => {
  await insertTalkCheck(db, { lang: 'en', topic: 't', transcript: '', fillers: {}, analysis });
  await deleteAllRows(db);
  expect(await listTalkChecks(db)).toEqual([]);
});

it('round-trips a take analysis through the metrics table', async () => {
  const session = await createSession(db, 'full');
  const rec = await insertRecording(db, { sessionId: session.id, kind: 'baseline', fileName: 'a.wav', durationMs: 9000 });
  await upsertMetrics(db, rec.id, analysisToMetrics({ ...analysis, fillerCount: null }));
  const back = metricsToAnalysis(await getMetrics(db, rec.id));
  expect(back).toEqual({ ...analysis, fillerCount: null });
  expect(metricsToAnalysis([])).toBeNull();
});
