import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream, type AudioStreamBuffer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { analyseBuffer, summarise, toMonoFloat32, type Frame, type TakeSummary } from '@/audio-metrics';

const FRAME_MS = 40;

export type MeterState =
  | { kind: 'idle' }
  | { kind: 'denied' }
  | { kind: 'listening'; levelDb: number | null; hz: number | null }
  | { kind: 'done'; summary: TakeSummary }
  | { kind: 'error'; message: string };

/**
 * Live microphone analysis on the device: loudness and pitch per 40 ms frame,
 * summarised when the user stops. Audio is analysed in memory and never stored.
 */
export function useVoiceMeter() {
  const [state, setState] = useState<MeterState>({ kind: 'idle' });
  const frames = useRef<Frame[]>([]);
  const carry = useRef<Float32Array>(new Float32Array(0));
  const sampleRate = useRef(16000);
  const lastUi = useRef(0);

  const onBuffer = useCallback((buffer: AudioStreamBuffer) => {
    sampleRate.current = buffer.sampleRate;
    const mono = toMonoFloat32(buffer.data, buffer.channels);
    // Keep the leftover partial frame for the next buffer.
    const joined = new Float32Array(carry.current.length + mono.length);
    joined.set(carry.current);
    joined.set(mono, carry.current.length);
    const size = Math.max(256, Math.round((buffer.sampleRate * FRAME_MS) / 1000));
    const usable = joined.length - (joined.length % size);
    const newFrames = analyseBuffer(joined.subarray(0, usable), buffer.sampleRate, FRAME_MS);
    carry.current = joined.slice(usable);
    frames.current.push(...newFrames);

    const now = Date.now();
    const last = newFrames[newFrames.length - 1];
    if (last && now - lastUi.current > 80) {
      lastUi.current = now;
      setState({ kind: 'listening', levelDb: last.db, hz: last.hz });
    }
  }, []);

  const { stream } = useAudioStream({ sampleRate: 16000, channels: 1, encoding: 'float32', onBuffer });

  const start = useCallback(async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setState({ kind: 'denied' });
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      frames.current = [];
      carry.current = new Float32Array(0);
      setState({ kind: 'listening', levelDb: null, hz: null });
      await stream.start();
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, [stream]);

  const stop = useCallback(() => {
    try {
      stream.stop();
    } catch {
      // Already stopped.
    }
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const frameSeconds = Math.max(256, Math.round((sampleRate.current * FRAME_MS) / 1000)) / sampleRate.current;
    setState({ kind: 'done', summary: summarise(frames.current, frameSeconds) });
  }, [stream]);

  const reset = useCallback(() => setState({ kind: 'idle' }), []);

  // Never leave the mic open when the screen goes away.
  useEffect(
    () => () => {
      try {
        stream.stop();
      } catch {
        // ignore
      }
    },
    [stream],
  );

  return { state, start, stop, reset };
}
