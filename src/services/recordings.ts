import { deleteAllRecordingFiles, deleteRecordingFile, persistRecording } from '@/audio/recordingStore';
import { deleteAllRows, insertRecording } from '@/db/repositories';
import type { Db, Recording, RecordingKind } from '@/db/types';

/**
 * Moves a temp take into permanent storage and records it in SQLite.
 * If the DB write fails the file is removed so storage never holds orphans.
 */
export async function saveTake(
  db: Db,
  sessionId: number,
  kind: RecordingKind,
  take: { uri: string; durationMs: number },
): Promise<Recording> {
  const fileName = await persistRecording(take.uri, kind);
  try {
    return await insertRecording(db, { sessionId, kind, fileName, durationMs: take.durationMs });
  } catch (e) {
    deleteRecordingFile(fileName);
    throw e;
  }
}

/** Settings → "Delete all data". Removes every row and every audio file. */
export async function deleteAllUserData(db: Db): Promise<void> {
  await deleteAllRows(db);
  deleteAllRecordingFiles();
}
