/**
 * On-device voice measurements from raw PCM (float32, mono). Pure functions, no
 * platform code, so everything here is unit-tested with synthetic signals.
 *
 * - RMS loudness in dBFS
 * - YIN pitch detection (de Cheveigné & Kawahara, 2002)
 * - per-take summaries: evenness of a hiss / held tone, pitch steadiness, range
 */

/** Frame analysis window (samples are resampled to this rate's scale by the caller's sampleRate). */
export const SILENCE_DBFS = -50;

export function rms(frame: Float32Array): number {
  if (frame.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < frame.length; i++) {
    const v = frame[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / frame.length);
}

export function toDbfs(linear: number): number {
  return linear <= 1e-9 ? -180 : 20 * Math.log10(linear);
}

/**
 * YIN fundamental-frequency estimate. Returns Hz, or null for unvoiced / noisy frames.
 * `threshold` is the absolute threshold on the cumulative-mean-normalised difference (0.1–0.2 typical).
 */
export function yinPitch(
  frame: Float32Array,
  sampleRate: number,
  { minHz = 60, maxHz = 1100, threshold = 0.15 }: { minHz?: number; maxHz?: number; threshold?: number } = {},
): number | null {
  const maxTau = Math.min(Math.floor(sampleRate / minHz), Math.floor(frame.length / 2));
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  if (maxTau <= minTau) return null;

  const W = frame.length - maxTau;
  const d = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < W; i++) {
      const diff = (frame[i] ?? 0) - (frame[i + tau] ?? 0);
      sum += diff * diff;
    }
    d[tau] = sum;
  }

  // Cumulative mean normalised difference.
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += d[tau] ?? 0;
    cmnd[tau] = running > 0 ? ((d[tau] ?? 0) * tau) / running : 1;
  }

  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if ((cmnd[t] ?? 1) < threshold) {
      // Walk to the local minimum.
      while (t + 1 <= maxTau && (cmnd[t + 1] ?? 1) < (cmnd[t] ?? 1)) t++;
      tau = t;
      break;
    }
  }
  if (tau === -1) return null;

  // Parabolic interpolation around tau for sub-sample accuracy.
  const x0 = tau > 1 ? (cmnd[tau - 1] ?? 0) : (cmnd[tau] ?? 0);
  const x1 = cmnd[tau] ?? 0;
  const x2 = tau + 1 <= maxTau ? (cmnd[tau + 1] ?? 0) : x1;
  const denom = x0 + x2 - 2 * x1;
  const better = denom !== 0 ? tau + (x0 - x2) / (2 * denom) : tau;
  return sampleRate / better;
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** MIDI note number (fractional) for a frequency; A4 = 440 Hz = 69. */
export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** "A3", "C#4"… nearest equal-tempered note. */
export function noteName(hz: number): string {
  const m = Math.round(hzToMidi(hz));
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

export type Frame = { db: number; hz: number | null };

/** Splits a buffer into ~40 ms frames and analyses each. */
export function analyseBuffer(samples: Float32Array, sampleRate: number, frameMs = 40): Frame[] {
  const size = Math.max(256, Math.round((sampleRate * frameMs) / 1000));
  const frames: Frame[] = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    const frame = samples.subarray(start, start + size);
    const db = toDbfs(rms(frame));
    frames.push({ db, hz: db > SILENCE_DBFS ? yinPitch(frame, sampleRate) : null });
  }
  return frames;
}

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const std = (xs: readonly number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

export type TakeSummary = {
  /** Seconds of sound above the silence floor. */
  soundSeconds: number;
  /** Average loudness while sounding, dBFS. */
  meanDb: number;
  /**
   * Loudness evenness 0–100: 100 = perfectly steady. Ignores the first and last
   * 10% of the sound so a natural onset / release isn't punished.
   */
  evenness: number;
  /** Std-dev of pitch in semitones while voiced (lower = steadier), or null if no pitch. */
  pitchStdSemitones: number | null;
  /** Median pitch, Hz. */
  medianHz: number | null;
  lowestHz: number | null;
  highestHz: number | null;
  /** Range covered in semitones (from 5th to 95th percentile, to ignore glitches). */
  rangeSemitones: number | null;
};

const percentile = (sorted: readonly number[], p: number) =>
  sorted.length ? (sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] ?? 0) : 0;

export function summarise(frames: readonly Frame[], frameSeconds: number): TakeSummary {
  const sounding = frames.filter((f) => f.db > SILENCE_DBFS);
  const trim = Math.floor(sounding.length * 0.1);
  const core = sounding.slice(trim, sounding.length - trim);
  const dbs = core.map((f) => f.db);
  // 1 dB of wobble ≈ -12 points: a 0.5 dB std is excellent, 4 dB is bumpy.
  const evenness = core.length >= 3 ? Math.round(Math.max(0, Math.min(100, 100 - std(dbs) * 12))) : 0;

  const midis = sounding.flatMap((f) => (f.hz ? [hzToMidi(f.hz)] : [])).sort((a, b) => a - b);
  const hasPitch = midis.length >= 3;
  const lo = percentile(midis, 0.05);
  const hi = percentile(midis, 0.95);
  return {
    soundSeconds: sounding.length * frameSeconds,
    meanDb: Math.round(mean(sounding.map((f) => f.db)) * 10) / 10,
    evenness,
    pitchStdSemitones: hasPitch ? Math.round(std(midis) * 100) / 100 : null,
    medianHz: hasPitch ? midiToHz(percentile(midis, 0.5)) : null,
    lowestHz: hasPitch ? midiToHz(lo) : null,
    highestHz: hasPitch ? midiToHz(hi) : null,
    rangeSemitones: hasPitch ? Math.round((hi - lo) * 10) / 10 : null,
  };
}

/** What the meter measures for an exercise, and the yes / mostly / no it suggests. */
export type MeasureKind = 'evenness' | 'steady_pitch' | 'range';

export function suggestAnswer(kind: MeasureKind, s: TakeSummary): 'yes' | 'mostly' | 'no' | null {
  if (s.soundSeconds < 1) return null;
  switch (kind) {
    case 'evenness':
      return s.evenness >= 75 ? 'yes' : s.evenness >= 55 ? 'mostly' : 'no';
    case 'steady_pitch':
      if (s.pitchStdSemitones === null) return null;
      return s.pitchStdSemitones <= 0.35 ? 'yes' : s.pitchStdSemitones <= 0.7 ? 'mostly' : 'no';
    case 'range':
      // For glides, a smooth take shows pitch most of the time it's sounding.
      return s.rangeSemitones === null ? null : s.rangeSemitones >= 5 ? 'yes' : s.rangeSemitones >= 3 ? 'mostly' : 'no';
  }
}

/** Float32 PCM from an ArrayBuffer, downmixed to mono. */
export function toMonoFloat32(data: ArrayBuffer, channels: number): Float32Array {
  const all = new Float32Array(data);
  if (channels <= 1) return all;
  const out = new Float32Array(Math.floor(all.length / channels));
  for (let i = 0; i < out.length; i++) {
    let s = 0;
    for (let c = 0; c < channels; c++) s += all[i * channels + c] ?? 0;
    out[i] = s / channels;
  }
  return out;
}
