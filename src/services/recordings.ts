import { deleteAllRecordingFiles, deleteRecordingFile, persistRecording } from '@/audio/recordingStore';
import type { SpeechAnalysis } from '@/audio-metrics/speech';
import { deleteAllRows, insertRecording, upsertMetrics } from '@/db/repositories';
import type { Db, Metric, MetricName, Recording, RecordingKind } from '@/db/types';

/** SpeechAnalysis → rows for the `metrics` table (null values are skipped). */
export function analysisToMetrics(a: SpeechAnalysis): Partial<Record<MetricName, number>> {
  const m: Partial<Record<MetricName, number>> = { speaking_ms: Math.round(a.speakingSeconds * 1000) };
  if (a.pauseCount !== null) m.pause_count = a.pauseCount;
  if (a.pauseTotalMs !== null) m.pause_total_ms = a.pauseTotalMs;
  if (a.wpm !== null) m.wpm = a.wpm;
  if (a.meanDb !== null) m.loudness_mean_dbfs = a.meanDb;
  if (a.dropoffDb !== null) m.dropoff_db = a.dropoffDb;
  if (a.medianHz !== null) m.f0_median_hz = a.medianHz;
  if (a.pitchStdSemitones !== null) m.pitch_std_semitones = a.pitchStdSemitones;
  if (a.fillerCount !== null) m.filler_count = a.fillerCount;
  return m;
}

/** Stored metrics → SpeechAnalysis, or null if the recording was never measured (older takes). */
export function metricsToAnalysis(rows: readonly Metric[]): SpeechAnalysis | null {
  if (rows.length === 0) return null;
  const v = new Map(rows.map((r) => [r.name, r.value]));
  const get = (k: MetricName) => v.get(k) ?? null;
  return {
    speakingSeconds: (get('speaking_ms') ?? 0) / 1000,
    wpm: get('wpm'),
    pauseCount: get('pause_count'),
    pauseTotalMs: get('pause_total_ms'),
    meanDb: get('loudness_mean_dbfs'),
    dropoffDb: get('dropoff_db'),
    medianHz: get('f0_median_hz'),
    pitchStdSemitones: get('pitch_std_semitones'),
    fillerCount: get('filler_count'),
  };
}

/**
 * Moves a temp take into permanent storage and records it in SQLite.
 * If the DB write fails the file is removed so storage never holds orphans.
 */
export async function saveTake(
  db: Db,
  sessionId: number,
  kind: RecordingKind,
  take: { uri: string; durationMs: number; analysis?: SpeechAnalysis },
): Promise<Recording> {
  const fileName = await persistRecording(take.uri, kind);
  let rec: Recording;
  try {
    rec = await insertRecording(db, { sessionId, kind, fileName, durationMs: take.durationMs });
  } catch (e) {
    deleteRecordingFile(fileName);
    throw e;
  }
  // Measurements are a bonus: never lose the recording because they failed to save.
  if (take.analysis) await upsertMetrics(db, rec.id, analysisToMetrics(take.analysis)).catch(() => undefined);
  return rec;
}

/** Settings → "Delete all data". Removes every row and every audio file. */
export async function deleteAllUserData(db: Db): Promise<void> {
  await deleteAllRows(db);
  deleteAllRecordingFiles();
}
