import { encodeWav16 } from '../drone';
import type { Frame } from '../index';
import {
  analyseSpeech,
  compareTakes,
  countWords,
  findFillers,
  parseWav,
  tipsFor,
  totalFillers,
  type SpeechAnalysis,
} from '../speech';

const F = 0.04; // 40 ms frames
const frames = (spec: [number, number, number | null][]): Frame[] =>
  spec.flatMap(([seconds, db, hz]) => Array.from({ length: Math.round(seconds / F) }, () => ({ db, hz })));

describe('analyseSpeech', () => {
  // 0.5 s silence, 2 s speech, 0.6 s pause, 2 s speech, 0.5 s silence
  const take = frames([
    [0.5, -70, null],
    [2, -22, 200],
    [0.6, -70, null],
    [2, -22, 220],
    [0.5, -70, null],
  ]);

  it('measures the speaking span, pace and pauses', () => {
    const a = analyseSpeech(take, F, { wordCount: 12 });
    expect(a.speakingSeconds).toBeCloseTo(4.6, 1);
    expect(a.wpm).toBe(Math.round((12 / 4.6) * 60));
    expect(a.pauseCount).toBe(1);
    expect(a.pauseTotalMs).toBeCloseTo(600, -2);
    expect(a.meanDb).toBeCloseTo(-22, 0);
  });

  it('ignores gaps shorter than 0.3 s (stop consonants)', () => {
    const a = analyseSpeech(frames([[1, -20, 200], [0.12, -70, null], [1, -20, 200]]), F);
    expect(a.pauseCount).toBe(0);
  });

  it('detects trailing off at the end', () => {
    const a = analyseSpeech(frames([[3, -20, 200], [1, -32, 200]]), F);
    expect(a.dropoffDb).toBeLessThan(-10);
  });

  it('measures pitch variety (monotone vs expressive)', () => {
    const flat = analyseSpeech(frames([[3, -20, 200]]), F);
    const lively = analyseSpeech(frames([[1, -20, 180], [1, -20, 240], [1, -20, 160]]), F);
    expect(flat.pitchStdSemitones).toBe(0);
    expect(lively.pitchStdSemitones ?? 0).toBeGreaterThan(2);
  });

  it('adapts to background noise', () => {
    const noisy = frames([[1, -45, null], [2, -18, 200], [1, -45, null]]);
    expect(analyseSpeech(noisy, F).speakingSeconds).toBeCloseTo(2, 1);
  });

  it('returns empty results for silence', () => {
    expect(analyseSpeech(frames([[2, -80, null]]), F).meanDb).toBeNull();
  });
});

describe('words and fillers', () => {
  it('counts words in all three scripts', () => {
    expect(countWords('Hello, world — how are you?')).toBe(5);
    expect(countWords('आज मैं साफ़ बोलूँगा।')).toBe(4);
    expect(countWords('ఈరోజు నేను స్పష్టంగా మాట్లాడతాను.')).toBe(4);
  });

  it('finds single and multi-word fillers', () => {
    const m = findFillers('Um, so I was, like, you know, basically like done. Unlike you.', 'en');
    expect(m.get('um')).toBe(1);
    expect(m.get('like')).toBe(2); // not "unlike"
    expect(m.get('you know')).toBe(1);
    expect(totalFillers(m)).toBe(5);
  });

  it('finds Hindi and Telugu fillers, plus code-mixed English', () => {
    expect(totalFillers(findFillers('मतलब मैं basically कह रहा था', 'hi'))).toBe(2);
    expect(totalFillers(findFillers('అంటే నేను actually చెప్పాను', 'te'))).toBe(2);
  });
});

const base: SpeechAnalysis = {
  speakingSeconds: 8,
  wpm: 190,
  pauseCount: 0,
  pauseTotalMs: 0,
  meanDb: -30,
  dropoffDb: -8,
  medianHz: 200,
  pitchStdSemitones: 1,
  fillerCount: null,
};

describe('compare and tips', () => {
  it('judges each change against the target', () => {
    const after = { ...base, wpm: 150, dropoffDb: -2, pitchStdSemitones: 2.5, meanDb: -30.5 };
    const c = new Map(compareTakes(base, after, 'en').map((x) => [x.key, x.better]));
    expect(c.get('wpm')).toBe(true);
    expect(c.get('dropoffDb')).toBe(true);
    expect(c.get('pitchStdSemitones')).toBe(true);
    expect(c.get('meanDb')).toBeNull(); // within noise
  });

  it('pace that overshoots the range is worse', () => {
    const c = compareTakes({ ...base, wpm: 140 }, { ...base, wpm: 200 }, 'en');
    expect(c.find((x) => x.key === 'wpm')?.better).toBe(false);
  });

  it('gives fix-tips, or praise when nothing needs fixing', () => {
    expect(tipsFor(base, 'en')).toEqual(['tipTooFast', 'tipDropoff', 'tipMonotone']);
    expect(tipsFor({ ...base, wpm: 140, dropoffDb: 0, pitchStdSemitones: 3 }, 'en')).toEqual(['tipGood']);
    expect(tipsFor({ ...base, wpm: 100, dropoffDb: 0, pitchStdSemitones: 3 }, 'te')).toEqual(['tipGood']);
  });
});

describe('parseWav', () => {
  it('reads back what encodeWav16 wrote', () => {
    const src = Float32Array.from({ length: 1600 }, (_, i) => Math.sin(i / 10) * 0.5);
    const { sampleRate, samples } = parseWav(encodeWav16(src, 16000));
    expect(sampleRate).toBe(16000);
    expect(samples.length).toBe(1600);
    expect(samples[15]).toBeCloseTo(src[15] ?? 0, 3);
  });

  it('rejects non-WAV bytes', () => {
    expect(() => parseWav(new Uint8Array(20))).toThrow();
  });
});
