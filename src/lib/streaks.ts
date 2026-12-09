/** Practice streaks from YYYY-MM-DD date keys (any order, duplicates allowed). */

const dayNumber = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
};

/** Consecutive days practised ending today — or ending yesterday, so the streak survives until today is over. */
export function currentStreak(dates: readonly string[], today: string): number {
  const days = new Set(dates.map(dayNumber));
  const t = dayNumber(today);
  let d = days.has(t) ? t : t - 1;
  let n = 0;
  while (days.has(d)) {
    n++;
    d--;
  }
  return n;
}

export function bestStreak(dates: readonly string[]): number {
  const days = [...new Set(dates.map(dayNumber))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === (days[i - 1] ?? 0) + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Last `n` date keys ending at `today`, oldest first. */
export function lastNDays(today: string, n: number): string[] {
  const t = dayNumber(today);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date((t - (n - 1 - i)) * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
}

/** Sums minutes per date key over the given days. */
export function minutesByDay(entries: readonly { date: string; minutes: number }[], days: readonly string[]): number[] {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.date, (map.get(e.date) ?? 0) + e.minutes);
  return days.map((d) => map.get(d) ?? 0);
}
