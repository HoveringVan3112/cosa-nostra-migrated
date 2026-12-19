export function calculateDeathlessDays(dayCount: number, daysWithNoDeaths: number, hadDeath: boolean): { dayCount: number; daysWithNoDeaths: number } {
  if (hadDeath) {
    return { dayCount: dayCount + 1, daysWithNoDeaths: 0 };
  }
  return { dayCount: dayCount + 1, daysWithNoDeaths: daysWithNoDeaths + 1 };
}
