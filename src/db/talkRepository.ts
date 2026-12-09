import type { SpeechAnalysis } from '@/audio-metrics/speech';
import type { Lang } from '@/i18n';
import { toLocalDateKey } from '@/lib/dates';

import type { Db } from './types';

export type TalkCheck = {
  id: number;
  createdAt: number;
  localDate: string;
  lang: Lang;
  topic: string;
  transcript: string;
  fillers: Record<string, number>;
  analysis: SpeechAnalysis;
};

type Row = {
  id: number;
  created_at: number;
  local_date: string;
  lang: Lang;
  topic: string;
  transcript: string;
  fillers_json: string;
  analysis_json: string;
};

const fromRow = (r: Row): TalkCheck => ({
  id: r.id,
  createdAt: r.created_at,
  localDate: r.local_date,
  lang: r.lang,
  topic: r.topic,
  transcript: r.transcript,
  fillers: JSON.parse(r.fillers_json) as Record<string, number>,
  analysis: JSON.parse(r.analysis_json) as SpeechAnalysis,
});

export async function insertTalkCheck(
  db: Db,
  check: Omit<TalkCheck, 'id' | 'createdAt' | 'localDate'>,
  now: Date = new Date(),
): Promise<TalkCheck> {
  const localDate = toLocalDateKey(now);
  const res = await db.runAsync(
    'INSERT INTO talk_checks (created_at, local_date, lang, topic, transcript, fillers_json, analysis_json) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      now.getTime(),
      localDate,
      check.lang,
      check.topic,
      check.transcript,
      JSON.stringify(check.fillers),
      JSON.stringify(check.analysis),
    ],
  );
  return { ...check, id: res.lastInsertRowId, createdAt: now.getTime(), localDate };
}

/** Most recent first. */
export async function listTalkChecks(db: Db, limit = 30): Promise<TalkCheck[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM talk_checks ORDER BY created_at DESC, id DESC LIMIT ?', [
    limit,
  ]);
  return rows.map(fromRow);
}

export async function listTalkDates(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>('SELECT DISTINCT local_date FROM talk_checks', []);
  return rows.map((r) => r.local_date);
}
