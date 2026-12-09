import {
  analyseBuffer,
  hzToMidi,
  noteName,
  rms,
  suggestAnswer,
  summarise,
  toDbfs,
  toMonoFloat32,
  yinPitch,
} from '..';

const SR = 16000;

function tone(hz: number | ((t: number) => number), seconds: number, amp: number | ((t: number) => number) = 0.3) {
  const n = Math.round(SR * seconds);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = typeof hz === 'number' ? hz : hz(t);
    const a = typeof amp === 'number' ? amp : amp(t);
    phase += (2 * Math.PI * f) / SR;
    // A little 2nd/3rd harmonic so it's voice-like, not a pure sine.
    out[i] = a * (0.7 * Math.sin(phase) + 0.2 * Math.sin(2 * phase) + 0.1 * Math.sin(3 * phase));
  }
  return out;
}

function noise(seconds: number, amp: number, seed = 1) {
  let s = seed;
  const out = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < out.length; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    out[i] = amp * ((s / 2147483648) * 2 - 1);
  }
  return out;
}

describe('levels', () => {
  it('rms and dBFS', () => {
    expect(rms(new Float32Array([1, -1, 1, -1]))).toBeCloseTo(1);
    expect(toDbfs(1)).toBeCloseTo(0);
    expect(toDbfs(0.1)).toBeCloseTo(-20);
    expect(toDbfs(0)).toBe(-180);
  });
});

describe('YIN pitch', () => {
  it.each([82.4, 110, 196, 261.6, 440, 880])('finds %f Hz within 1%', (hz) => {
    const f = yinPitch(tone(hz, 0.05), SR);
    expect(f).not.toBeNull();
    expect(Math.abs((f ?? 0) - hz) / hz).toBeLessThan(0.01);
  });

  it('returns null for noise (a hiss has no pitch)', () => {
    expect(yinPitch(noise(0.05, 0.3), SR)).toBeNull();
  });

  it('note names', () => {
    expect(noteName(440)).toBe('A4');
    expect(noteName(261.63)).toBe('C4');
    expect(noteName(138.6)).toBe('C#3');
    expect(hzToMidi(440)).toBeCloseTo(69);
  });
});

describe('take summaries', () => {
  const frameSeconds = 0.04;

  it('a steady hiss is even; a pulsing one is not', () => {
    const steady = summarise(analyseBuffer(noise(4, 0.2), SR), frameSeconds);
    const pulsing = summarise(
      analyseBuffer(
        noise(4, 1).map((v, i) => v * (0.05 + 0.25 * (0.5 + 0.5 * Math.sin((2 * Math.PI * 2 * i) / SR)))),
        SR,
      ),
      frameSeconds,
    );
    expect(steady.evenness).toBeGreaterThanOrEqual(85);
    expect(pulsing.evenness).toBeLessThan(55);
    expect(suggestAnswer('evenness', steady)).toBe('yes');
    expect(suggestAnswer('evenness', pulsing)).toBe('no');
  });

  it('a held note is pitch-steady; a wobbly one is not', () => {
    const held = summarise(analyseBuffer(tone(220, 3), SR), frameSeconds);
    const wobbly = summarise(analyseBuffer(tone((t) => 220 * 2 ** (Math.sin(2 * Math.PI * 1.5 * t) / 12), 3), SR), frameSeconds);
    expect(held.pitchStdSemitones).toBeLessThan(0.1);
    expect(noteName(held.medianHz ?? 0)).toBe('A3');
    expect(suggestAnswer('steady_pitch', held)).toBe('yes');
    expect(suggestAnswer('steady_pitch', wobbly)).not.toBe('yes');
  });

  it('a siren covering an octave measures ~12 semitones of range', () => {
    const siren = summarise(analyseBuffer(tone((t) => 130.8 * 2 ** (Math.min(t, 3 - t) / 1.5), 3), SR), frameSeconds);
    expect(siren.rangeSemitones).toBeGreaterThan(10);
    expect(siren.rangeSemitones).toBeLessThan(13);
    expect(suggestAnswer('range', siren)).toBe('yes');
  });

  it('silence suggests nothing', () => {
    const quiet = summarise(analyseBuffer(new Float32Array(SR * 2), SR), frameSeconds);
    expect(quiet.soundSeconds).toBe(0);
    expect(suggestAnswer('evenness', quiet)).toBeNull();
  });

  it('downmixes stereo', () => {
    const stereo = new Float32Array([1, 0, 0.5, 0.5]).buffer;
    expect([...toMonoFloat32(stereo, 2)]).toEqual([0.5, 0.5]);
  });
});
