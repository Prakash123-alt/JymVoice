import { Directory, File, Paths } from 'expo-file-system';

import type { RecordingKind } from '@/db/types';

/**
 * All recordings live in <documents>/recordings. The DB stores only the file
 * name: on iOS the absolute container path changes across app updates.
 * Nothing in this directory ever leaves the device.
 */
const DIR_NAME = 'recordings';

export function recordingsDir(): Directory {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function recordingFile(fileName: string): File {
  return new File(recordingsDir(), fileName);
}

export function recordingUri(fileName: string): string {
  return recordingFile(fileName).uri;
}

function extensionOf(uri: string): string {
  const match = /\.([a-z0-9]+)(?:\?.*)?$/i.exec(uri);
  return match?.[1] ? `.${match[1].toLowerCase()}` : '.m4a';
}

/** Moves a freshly recorded temp file into permanent storage; returns its stored file name. */
export async function persistRecording(tempUri: string, kind: RecordingKind, now = Date.now()): Promise<string> {
  const fileName = `${kind}-${now}${extensionOf(tempUri)}`;
  const source = new File(tempUri);
  if (!source.exists) throw new Error('Recording file is missing — please record again.');
  await source.move(new File(recordingsDir(), fileName));
  return fileName;
}

/** Best-effort removal of a temp recording the user discarded. */
export function discardTempRecording(tempUri: string | null): void {
  if (!tempUri) return;
  try {
    const f = new File(tempUri);
    if (f.exists) f.delete();
  } catch {
    // Temp files live in cache; the OS will reclaim them anyway.
  }
}

export function deleteRecordingFile(fileName: string): void {
  const f = recordingFile(fileName);
  if (f.exists) f.delete();
}

export function deleteAllRecordingFiles(): void {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (dir.exists) dir.delete();
}
