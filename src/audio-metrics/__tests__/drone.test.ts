import { hzToMidi, yinPitch } from '..';
import { DRONE_CYCLE_SECONDS, DRONE_SAMPLE_RATE, encodeWav16, saHz, synthTanpura } from '../drone';

describe('tanpura drone', () => {
  it('Sa frequencies', () => {
    expect(saHz('A')).toBeCloseTo(220);
    expect(saHz('C')).toBeCloseTo(130.81, 1);
    expect(saHz('C#')).toBeCloseTo(138.59, 1);
  });

  const sa = saHz('C#');
  const drone = synthTanpura(sa);

  it('is one loop long and never clips', () => {
    expect(drone.length).toBe(Math.round(DRONE_SAMPLE_RATE * DRONE_CYCLE_SECONDS));
    let peak = 0;
    for (const v of drone) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeLessThanOrEqual(0.61);
    expect(peak).toBeGreaterThan(0.3);
  });

  it('the Sa pluck is in tune (same pitch class as Sa)', () => {
    const quarter = drone.length / 4;
    const frame = drone.subarray(Math.round(quarter + 0.2 * DRONE_SAMPLE_RATE), Math.round(quarter + 0.25 * DRONE_SAMPLE_RATE));
    const f = yinPitch(frame, DRONE_SAMPLE_RATE, { minHz: 50, threshold: 0.3 });
    expect(f).not.toBeNull();
    const cents = ((hzToMidi(f ?? 1) - hzToMidi(sa)) * 100) % 1200;
    expect(Math.min(Math.abs(cents), 1200 - Math.abs(cents))).toBeLessThan(30);
  });

  it('writes a valid 16-bit mono WAV', () => {
    const wav = encodeWav16(new Float32Array([0, 1, -1, 0.5]), 22050);
    const v = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE');
    expect(v.getUint32(24, true)).toBe(22050);
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getUint32(40, true)).toBe(8);
    expect(v.getInt16(46, true)).toBe(32767);
    expect(v.getInt16(48, true)).toBe(-32767);
    expect(wav.length).toBe(44 + 8);
  });
});
