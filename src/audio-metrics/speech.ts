/**
 * Speech analysis on the device: pace, pauses, loudness, end-of-sentence
 * energy and pitch variety from per-frame loudness/pitch, plus filler words
 * from a transcript. Pure functions — no I/O — so they are unit-tested.
 */
import type { Lang } from '@/i18n';

import { hzToMidi, midiToHz, SILENCE_DBFS, type Frame } from './index';

export type SpeechAnalysis = {
  /** From the first to the last sound, seconds. */
  speakingSeconds: number;
  /** Words per minute over the speaking span, if the word count is known. */
  wpm: number | null;
  /** Silences of at least MIN_PAUSE_S inside the speaking span (null when only a transcript was available). */
  pauseCount: number | null;
  pauseTotalMs: number | null;
  /** Average loudness while sounding, dBFS. */
  meanDb: number | null;
  /** Last quarter of the sound vs the rest, dB. Strongly negative = trailing off. */
  dropoffDb: number | null;
  medianHz: number | null;
  /** Pitch variety in semitones (std-dev). Very low = monotone. */
  pitchStdSemitones: number | null;
  /** Null when no transcript was available. */
  fillerCount: number | null;
};

export const MIN_PAUSE_S = 0.3;

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const std = (xs: readonly number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const pct = (sorted: readonly number[], p: number) =>
  sorted.length ? (sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] ?? 0) : 0;
const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Sound/silence threshold that adapts to background noise: 10 dB above the
 * quietest frames, but never so high that quiet speech counts as silence,
 * and never below the absolute silence floor.
 */
export function soundThreshold(frames: readonly Frame[]): number {
  const dbs = frames.map((f) => f.db).sort((a, b) => a - b);
  if (dbs.length === 0) return SILENCE_DBFS;
  const floor = pct(dbs, 0.1);
  const peak = pct(dbs, 0.95);
  // Quiet endings can sit ~20 dB under the loudest syllables and still be speech.
  return Math.max(SILENCE_DBFS, Math.min(floor + 10, peak - 20));
}

export function analyseSpeech(
  frames: readonly Frame[],
  frameSeconds: number,
  opts: { wordCount?: number | null; fillerCount?: number | null } = {},
): SpeechAnalysis {
  const threshold = soundThreshold(frames);
  const loud = frames.map((f) => f.db > threshold);
  const first = loud.indexOf(true);
  const last = loud.lastIndexOf(true);
  const empty: SpeechAnalysis = {
    speakingSeconds: 0,
    wpm: null,
    pauseCount: 0,
    pauseTotalMs: 0,
    meanDb: null,
    dropoffDb: null,
    medianHz: null,
    pitchStdSemitones: null,
    fillerCount: opts.fillerCount ?? null,
  };
  if (first === -1) return empty;

  const span = frames.slice(first, last + 1);
  const spanLoud = loud.slice(first, last + 1);
  const speakingSeconds = span.length * frameSeconds;

  let pauseCount = 0;
  let pauseFrames = 0;
  let run = 0;
  const minRun = Math.ceil(MIN_PAUSE_S / frameSeconds);
  for (const isLoud of [...spanLoud, true]) {
    if (!isLoud) run++;
    else {
      if (run >= minRun) {
        pauseCount++;
        pauseFrames += run;
      }
      run = 0;
    }
  }

  const sounding = span.filter((_, i) => spanLoud[i]);
  const dbs = sounding.map((f) => f.db);
  const cut = Math.floor(dbs.length * 0.75);
  const dropoffDb = dbs.length >= 8 ? round1(mean(dbs.slice(cut)) - mean(dbs.slice(0, cut))) : null;

  const midis = sounding.flatMap((f) => (f.hz ? [hzToMidi(f.hz)] : []));
  const sortedMidis = [...midis].sort((a, b) => a - b);
  const hasPitch = midis.length >= 5;

  const words = opts.wordCount ?? null;
  return {
    speakingSeconds: round1(speakingSeconds),
    wpm: words && speakingSeconds >= 1 ? Math.round((words / speakingSeconds) * 60) : null,
    pauseCount,
    pauseTotalMs: Math.round(pauseFrames * frameSeconds * 1000),
    meanDb: round1(mean(dbs)),
    dropoffDb,
    medianHz: hasPitch ? Math.round(midiToHz(pct(sortedMidis, 0.5))) : null,
    pitchStdSemitones: hasPitch ? Math.round(std(midis) * 100) / 100 : null,
    fillerCount: opts.fillerCount ?? null,
  };
}

// ---------------------------------------------------------------- words & fillers

/** Lower-cased word tokens; punctuation removed. Works for Latin, Devanagari and Telugu. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}'\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export const countWords = (text: string) => tokenize(text).length;

/**
 * Common fillers per language. English ones are included for Hindi/Telugu too,
 * since code-mixing ("basically", "actually") is normal in Indian speech.
 * Note: many recognisers drop "um"/"uh" from transcripts, so counts are a floor.
 */
const EN_FILLERS = [
  'um',
  'umm',
  'uh',
  'uhh',
  'er',
  'erm',
  'ah',
  'hmm',
  'like',
  'you know',
  'i mean',
  'basically',
  'actually',
  'literally',
  'kind of',
  'sort of',
];
export const FILLERS: Record<Lang, string[]> = {
  en: EN_FILLERS,
  hi: [...EN_FILLERS, 'मतलब', 'यानी', 'वो', 'अच्छा', 'क्या कहते हैं', 'जैसे कि', 'अं', 'उम', 'हम्म'],
  te: [...EN_FILLERS, 'అంటే', 'ఏంటంటే', 'అదీ', 'అది', 'మరి', 'అలా', 'ఆ', 'అం', 'హ్మ్'],
};

/** Counts each filler (single words and multi-word phrases) in the transcript. */
export function findFillers(text: string, lang: Lang): Map<string, number> {
  const tokens = tokenize(text);
  const counts = new Map<string, number>();
  for (const filler of FILLERS[lang]) {
    const parts = filler.split(' ');
    let n = 0;
    for (let i = 0; i + parts.length <= tokens.length; i++) {
      if (parts.every((p, j) => tokens[i + j] === p)) n++;
    }
    if (n > 0) counts.set(filler, n);
  }
  return counts;
}

export const totalFillers = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- targets, comparison, tips

/** Comfortable conversational pace (words per minute). Telugu words are longer, so fewer per minute. */
export const PACE_RANGE: Record<Lang, [number, number]> = {
  en: [120, 165],
  hi: [110, 160],
  te: [70, 115],
};
/** Ending more than this many dB quieter than the rest counts as trailing off. */
export const DROPOFF_LIMIT_DB = -5;
/** Below this pitch variety (semitones) speech sounds flat. */
export const MONOTONE_ST = 1.5;
export const FILLERS_PER_MIN_LIMIT = 4;

export type MetricKey = 'wpm' | 'pauseCount' | 'meanDb' | 'dropoffDb' | 'pitchStdSemitones' | 'fillerCount';

export type Comparison = {
  key: MetricKey;
  before: number;
  after: number;
  /** true = moved in a good direction, false = worse, null = no meaningful change. */
  better: boolean | null;
};

const distanceToRange = (x: number, [lo, hi]: [number, number]) => (x < lo ? lo - x : x > hi ? x - hi : 0);

/** How each measured value changed from before to after, and whether that is an improvement. */
export function compareTakes(before: SpeechAnalysis, after: SpeechAnalysis, lang: Lang): Comparison[] {
  const out: Comparison[] = [];
  const add = (key: MetricKey, b: number | null, a: number | null, judge: (b: number, a: number) => boolean | null) => {
    if (b === null || a === null) return;
    out.push({ key, before: b, after: a, better: judge(b, a) });
  };
  const closer = (db: number, da: number, eps: number) => (Math.abs(db - da) < eps ? null : da < db);

  add('wpm', before.wpm, after.wpm, (b, a) =>
    closer(distanceToRange(b, PACE_RANGE[lang]), distanceToRange(a, PACE_RANGE[lang]), 5),
  );
  add('meanDb', before.meanDb, after.meanDb, (b, a) =>
    // Louder is better up to a comfortable -12 dBFS; beyond that it's just loud.
    closer(Math.max(0, -12 - b), Math.max(0, -12 - a), 1.5),
  );
  add('dropoffDb', before.dropoffDb, after.dropoffDb, (b, a) => closer(Math.abs(Math.min(0, b)), Math.abs(Math.min(0, a)), 1));
  add('pitchStdSemitones', before.pitchStdSemitones, after.pitchStdSemitones, (b, a) =>
    // More variety is better until it is clearly expressive (~4 st).
    closer(Math.max(0, 4 - b), Math.max(0, 4 - a), 0.3),
  );
  add('pauseCount', before.pauseCount, after.pauseCount, () => null);
  add('fillerCount', before.fillerCount, after.fillerCount, (b, a) => (a === b ? null : a < b));
  return out;
}

export type TipKey = 'tipTooFast' | 'tipTooSlow' | 'tipFillers' | 'tipDropoff' | 'tipMonotone' | 'tipNoPauses' | 'tipQuiet' | 'tipGood';

/** The fix-tips that apply to one take, most important first. */
export function tipsFor(a: SpeechAnalysis, lang: Lang): TipKey[] {
  const tips: TipKey[] = [];
  const [lo, hi] = PACE_RANGE[lang];
  if (a.wpm !== null && a.wpm > hi) tips.push('tipTooFast');
  if (a.wpm !== null && a.wpm < lo) tips.push('tipTooSlow');
  const minutes = a.speakingSeconds / 60;
  if (a.fillerCount !== null && minutes > 0 && a.fillerCount / Math.max(minutes, 0.25) > FILLERS_PER_MIN_LIMIT) tips.push('tipFillers');
  if (a.dropoffDb !== null && a.dropoffDb < DROPOFF_LIMIT_DB) tips.push('tipDropoff');
  if (a.pitchStdSemitones !== null && a.pitchStdSemitones < MONOTONE_ST) tips.push('tipMonotone');
  if (a.pauseCount !== null && a.speakingSeconds >= 20 && a.pauseCount < a.speakingSeconds / 15) tips.push('tipNoPauses');
  if (a.meanDb !== null && a.meanDb < -35) tips.push('tipQuiet');
  if (tips.length === 0) tips.push('tipGood');
  return tips;
}

/** Fallback when no audio could be analysed: pace from the transcript and the recording time only. */
export function transcriptOnlyAnalysis(wordCount: number, seconds: number, fillerCount: number): SpeechAnalysis {
  return {
    speakingSeconds: Math.round(seconds * 10) / 10,
    wpm: seconds >= 1 ? Math.round((wordCount / seconds) * 60) : null,
    pauseCount: null,
    pauseTotalMs: null,
    meanDb: null,
    dropoffDb: null,
    medianHz: null,
    pitchStdSemitones: null,
    fillerCount,
  };
}

// ---------------------------------------------------------------- WAV reading

/** Reads a PCM WAV (16-bit int or 32-bit float). Returns mono float samples. */
export function parseWav(bytes: Uint8Array): { sampleRate: number; samples: Float32Array } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o] ?? 0, bytes[o + 1] ?? 0, bytes[o + 2] ?? 0, bytes[o + 3] ?? 0);
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Not a WAV file');

  let format = 1;
  let channels = 1;
  let sampleRate = 16000;
  let bits = 16;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    let size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ') {
      format = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
      if (format === 0xfffe) format = bits === 32 && size >= 26 ? view.getUint16(body + 24, true) : 1;
    } else if (id === 'data') {
      // Streaming writers sometimes leave the size as 0 or too large.
      if (size === 0 || body + size > bytes.length) size = bytes.length - body;
      const bytesPerSample = bits / 8;
      const frames = Math.floor(size / (bytesPerSample * channels));
      const out = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) {
          const p = body + (i * channels + c) * bytesPerSample;
          sum += format === 3 && bits === 32 ? view.getFloat32(p, true) : view.getInt16(p, true) / 32768;
        }
        out[i] = sum / channels;
      }
      return { sampleRate, samples: out };
    }
    offset = body + size + (size % 2);
  }
  throw new Error('WAV file has no audio data');
}
