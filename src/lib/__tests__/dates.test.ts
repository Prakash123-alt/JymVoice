import { formatClock, toLocalDateKey } from '../dates';

describe('toLocalDateKey', () => {
  it('uses local calendar fields with zero padding', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(toLocalDateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [999, '0:00'],
    [7000, '0:07'],
    [65000, '1:05'],
    [-50, '0:00'],
  ])('%i ms -> %s', (ms, expected) => {
    expect(formatClock(ms)).toBe(expected);
  });
});
