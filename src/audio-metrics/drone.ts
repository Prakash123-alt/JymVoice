/**
 * A tanpura-style drone, synthesised on the device (no audio files shipped).
 * Four plucked strings per cycle — Pa (low), Sa, Sa, Sa (low) — each a bright,
 * slowly decaying harmonic tone that rings into the next cycle so the loop is seamless.
 */

export const DRONE_SAMPLE_RATE = 22050;
/** One full pluck cycle; the file loops it. */
export const DRONE_CYCLE_SECONDS = 4.8;

/** Sa choices: C3 … B3 covers most singers' tonic (men ~C#3–D#3, women ~G#3–A#3). */
export const SA_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type SaNote = (typeof SA_NOTES)[number];

export function saHz(note: SaNote): number {
  const semitonesFromA = SA_NOTES.indexOf(note) - 9; // A3 = 220 Hz
  return 220 * 2 ** (semitonesFromA / 12);
}

export function synthTanpura(sa: number, sampleRate = DRONE_SAMPLE_RATE): Float32Array {
  const n = Math.round(sampleRate * DRONE_CYCLE_SECONDS);
  const out = new Float32Array(n);
  const step = n / 4;
  // String frequencies in pluck order: Pa (mandra), Sa, Sa, Sa (mandra).
  const strings = [sa * 0.75, sa, sa, sa / 2];
  const decay = 1.6; // seconds to ~37%
  const harmonics = 12;

  strings.forEach((f0, s) => {
    const start = Math.round(s * step);
    // Slight detune per string gives the shimmering chorus of a real tanpura.
    const f = f0 * (1 + (s - 1.5) * 0.0007);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t / decay) * Math.min(1, t / 0.004);
      if (t > 0.01 && env < 1e-4) break;
      let v = 0;
      for (let h = 1; h <= harmonics; h++) {
        // "Jawari" brightness: upper partials swell then fade.
        const bright = Math.exp(-(h - 1) / 4) * (1 + 0.6 * Math.sin(Math.PI * Math.min(1, t / 1.2)) * (h > 3 ? 1 : 0));
        v += (bright / h ** 0.6) * Math.sin(2 * Math.PI * f * h * t);
      }
      const idx = (start + i) % n; // wrap the ringing tail to the loop start
      out[idx] = (out[idx] ?? 0) + env * v;
    }
  });

  // Normalise to a gentle level.
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  const gain = peak > 0 ? 0.6 / peak : 0;
  for (let i = 0; i < n; i++) out[i] = (out[i] ?? 0) * gain;
  return out;
}

/** 16-bit mono PCM WAV. */
export function encodeWav16(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const ascii = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  v.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    v.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return new Uint8Array(buf);
}
