import { bestStreak, currentStreak, lastNDays, minutesByDay } from '../streaks';

describe('streaks', () => {
  const dates = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-01', '2026-12-02'];

  it('counts back from today', () => {
    expect(currentStreak([...dates, '2026-12-09'], '2026-12-09')).toBe(5);
  });

  it('keeps yesterday’s streak alive until today is over', () => {
    expect(currentStreak(dates, '2026-12-09')).toBe(4);
  });

  it('breaks after a missed day', () => {
    expect(currentStreak(dates, '2026-12-10')).toBe(0);
  });

  it('handles month boundaries and duplicates', () => {
    expect(currentStreak(['2026-11-30', '2026-12-01', '2026-12-01'], '2026-12-01')).toBe(2);
  });

  it('best streak', () => {
    expect(bestStreak(dates)).toBe(4);
    expect(bestStreak([])).toBe(0);
  });

  it('last N days and minutes per day', () => {
    const days = lastNDays('2026-12-02', 3);
    expect(days).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(
      minutesByDay(
        [
          { date: '2026-12-01', minutes: 10 },
          { date: '2026-12-01', minutes: 5 },
          { date: '2026-12-02', minutes: 3 },
        ],
        days,
      ),
    ).toEqual([0, 15, 3]);
  });
});
