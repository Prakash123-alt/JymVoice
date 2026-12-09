import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingStatus,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { discardTempRecording } from './recordingStore';
import { MIN_RECORDING_MS, VOICE_RECORDING } from './recordingOptions';

export type RecorderPhase =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'recording'; startedAt: number }
  | { kind: 'done'; uri: string; durationMs: number }
  | { kind: 'error'; message: string };

export type TimedRecorder = {
  phase: RecorderPhase;
  /** Elapsed recording time in ms (updates ~10 Hz while recording). */
  elapsedMs: number;
  /** Input level in dBFS (≈ -60 silence … 0 clipping), or null if unavailable. */
  levelDb: number | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  /** Discards the current take (deletes its temp file) and returns to idle. */
  reset: () => void;
};

/** Playback after recording: on iOS, leaving record mode on routes audio to the earpiece. */
async function enterPlaybackMode() {
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
}

/**
 * Records a single take of at most `maxSeconds`, auto-stopping at the limit.
 * Mic permission is requested just-in-time on the first `start()`.
 */
export function useTimedRecorder(maxSeconds: number): TimedRecorder {
  const [phase, setPhaseState] = useState<RecorderPhase>({ kind: 'idle' });
  // Mirror of `phase` that native callbacks can read synchronously.
  const phaseRef = useRef<RecorderPhase>(phase);
  const setPhase = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);
  // Guards against handling the same finish twice (status event + manual stop).
  const finishingRef = useRef(false);

  const handleFinished = useCallback((url: string | null, error: string | null) => {
    const current = phaseRef.current;
    if (current.kind !== 'recording' || finishingRef.current) return;
    finishingRef.current = true;
    const durationMs = Math.min(Date.now() - current.startedAt, maxSeconds * 1000);
    void enterPlaybackMode();
    if (error || !url) {
      setPhase({ kind: 'error', message: error ?? 'Recording failed. Please try again.' });
    } else if (durationMs < MIN_RECORDING_MS) {
      discardTempRecording(url);
      setPhase({ kind: 'error', message: 'That was very short — tap record and read the whole sentence.' });
    } else {
      setPhase({ kind: 'done', uri: url, durationMs });
    }
  }, [maxSeconds, setPhase]);

  const onStatus = useCallback(
    (status: RecordingStatus) => {
      if (status.isFinished || status.hasError) handleFinished(status.url, status.hasError ? status.error : null);
    },
    [handleFinished],
  );

  const recorder = useAudioRecorder(VOICE_RECORDING, onStatus);
  const state = useAudioRecorderState(recorder, 100);

  const start = useCallback(async () => {
    const k = phaseRef.current.kind;
    if (k === 'recording' || k === 'requesting') return;
    if (phaseRef.current.kind === 'done') discardTempRecording(phaseRef.current.uri);
    setPhase({ kind: 'requesting' });
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setPhase({ kind: 'denied', canAskAgain: perm.canAskAgain });
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      finishingRef.current = false;
      recorder.record({ forDuration: maxSeconds });
      setPhase({ kind: 'recording', startedAt: Date.now() });
    } catch (e) {
      await enterPlaybackMode().catch(() => undefined);
      setPhase({ kind: 'error', message: e instanceof Error ? e.message : 'Could not start the microphone.' });
    }
  }, [recorder, maxSeconds, setPhase]);

  const stop = useCallback(async () => {
    if (phaseRef.current.kind !== 'recording') return;
    try {
      await recorder.stop();
      // Some platforms emit no finish event for a manual stop; uri is set once stopped.
      handleFinished(recorder.uri, null);
    } catch (e) {
      handleFinished(null, e instanceof Error ? e.message : 'Could not stop recording.');
    }
  }, [recorder, handleFinished]);

  const reset = useCallback(() => {
    const current = phaseRef.current;
    if (current.kind === 'recording') return;
    if (current.kind === 'done') discardTempRecording(current.uri);
    setPhase({ kind: 'idle' });
  }, [setPhase]);

  // Stop the mic if the screen unmounts mid-take.
  useEffect(() => {
    return () => {
      if (phaseRef.current.kind === 'recording') {
        recorder.stop().catch(() => undefined);
        void enterPlaybackMode().catch(() => undefined);
      }
    };
  }, [recorder]);

  const recording = phase.kind === 'recording';
  return {
    phase,
    elapsedMs: recording ? Math.min(state.durationMillis, maxSeconds * 1000) : 0,
    levelDb: recording && typeof state.metering === 'number' ? state.metering : null,
    start,
    stop,
    reset,
  };
}
