import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream, type AudioStreamBuffer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';

import { analyseBuffer, toMonoFloat32, type Frame } from '@/audio-metrics';
import { encodeWav16 } from '@/audio-metrics/drone';
import { analyseSpeech, type SpeechAnalysis } from '@/audio-metrics/speech';

import { discardTempRecording } from './recordingStore';
import { MIN_RECORDING_MS } from './recordingOptions';

const FRAME_MS = 40;
const SAMPLE_RATE = 16000;

export type RecorderPhase =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'recording'; startedAt: number }
  | { kind: 'done'; uri: string; durationMs: number; analysis: SpeechAnalysis }
  | { kind: 'error'; code: 'tooShort' | 'failed'; message?: string };

export type StreamRecorder = {
  phase: RecorderPhase;
  elapsedMs: number;
  /** Input level in dBFS, or null when not recording. */
  levelDb: number | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  reset: () => void;
};

async function enterPlaybackMode() {
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
}

/**
 * Records one take of at most `maxSeconds` as 16 kHz mono WAV from the raw PCM
 * stream, analysing it while recording. The file on disk is exactly the audio
 * that was measured. `wordCount` (the script's words) turns the speaking span into words per minute.
 */
export function useStreamRecorder(maxSeconds: number, wordCount: number | null): StreamRecorder {
  const [phase, setPhaseState] = useState<RecorderPhase>({ kind: 'idle' });
  const phaseRef = useRef<RecorderPhase>(phase);
  const setPhase = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);
  const [live, setLive] = useState<{ elapsedMs: number; levelDb: number | null }>({ elapsedMs: 0, levelDb: null });

  const chunks = useRef<Float32Array[]>([]);
  const total = useRef(0);
  const carry = useRef<Float32Array>(new Float32Array(0));
  const frames = useRef<Frame[]>([]);
  const rate = useRef(SAMPLE_RATE);
  const lastUi = useRef(0);
  const finishing = useRef(false);
  const finishRef = useRef<() => Promise<void>>(async () => undefined);

  const onBuffer = useCallback(
    (buffer: AudioStreamBuffer) => {
      if (phaseRef.current.kind !== 'recording' || finishing.current) return;
      rate.current = buffer.sampleRate;
      const mono = toMonoFloat32(buffer.data, buffer.channels).slice();
      chunks.current.push(mono);
      total.current += mono.length;

      const joined = new Float32Array(carry.current.length + mono.length);
      joined.set(carry.current);
      joined.set(mono, carry.current.length);
      const size = Math.max(256, Math.round((buffer.sampleRate * FRAME_MS) / 1000));
      const usable = joined.length - (joined.length % size);
      const newFrames = analyseBuffer(joined.subarray(0, usable), buffer.sampleRate, FRAME_MS);
      carry.current = joined.slice(usable);
      frames.current.push(...newFrames);

      const elapsedMs = (total.current / buffer.sampleRate) * 1000;
      const now = Date.now();
      if (now - lastUi.current > 90) {
        lastUi.current = now;
        setLive({ elapsedMs, levelDb: newFrames[newFrames.length - 1]?.db ?? null });
      }
      if (elapsedMs >= maxSeconds * 1000) setTimeout(() => void finishRef.current(), 0);
    },
    [maxSeconds],
  );

  const { stream } = useAudioStream({ sampleRate: SAMPLE_RATE, channels: 1, encoding: 'float32', onBuffer });

  const finish = useCallback(async () => {
    if (phaseRef.current.kind !== 'recording' || finishing.current) return;
    finishing.current = true;
    try {
      stream.stop();
    } catch {
      // already stopped
    }
    await enterPlaybackMode().catch(() => undefined);
    setLive({ elapsedMs: 0, levelDb: null });

    const sr = rate.current;
    const durationMs = Math.round((total.current / sr) * 1000);
    if (durationMs < MIN_RECORDING_MS) {
      setPhase({ kind: 'error', code: 'tooShort' });
      return;
    }
    try {
      const samples = new Float32Array(total.current);
      let o = 0;
      for (const c of chunks.current) {
        samples.set(c, o);
        o += c.length;
      }
      chunks.current = [];
      const file = new File(Paths.cache, `take-${Date.now()}.wav`);
      file.create({ overwrite: true });
      await file.write(encodeWav16(samples, sr));
      const frameSeconds = Math.max(256, Math.round((sr * FRAME_MS) / 1000)) / sr;
      const analysis = analyseSpeech(frames.current, frameSeconds, { wordCount });
      setPhase({ kind: 'done', uri: file.uri, durationMs, analysis });
    } catch (e) {
      setPhase({ kind: 'error', code: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  }, [stream, wordCount, setPhase]);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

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
      chunks.current = [];
      total.current = 0;
      carry.current = new Float32Array(0);
      frames.current = [];
      finishing.current = false;
      setPhase({ kind: 'recording', startedAt: Date.now() });
      await stream.start();
    } catch (e) {
      await enterPlaybackMode().catch(() => undefined);
      setPhase({ kind: 'error', code: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  }, [stream, setPhase]);

  const reset = useCallback(() => {
    const current = phaseRef.current;
    if (current.kind === 'recording') return;
    if (current.kind === 'done') discardTempRecording(current.uri);
    setPhase({ kind: 'idle' });
  }, [setPhase]);

  useEffect(
    () => () => {
      if (phaseRef.current.kind === 'recording') {
        try {
          stream.stop();
        } catch {
          // ignore
        }
        void enterPlaybackMode().catch(() => undefined);
      }
    },
    [stream],
  );

  const recording = phase.kind === 'recording';
  return {
    phase,
    elapsedMs: recording ? Math.min(live.elapsedMs, maxSeconds * 1000) : 0,
    levelDb: recording ? live.levelDb : null,
    start,
    stop: finish,
    reset,
  };
}
