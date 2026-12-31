// Days are "YYYY-MM-DD" strings, which sort and compare in date order.

/** The day `n` days after `day`, or before it if `n` is negative. */
export function addDays(day: string, n: number): string {
  const date = new Date(`${day}T00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/**
 * The night a gig belongs to, from its London date and time ("HH:MM"). A night
 * runs from 6am to 6am, so a 00:30 start is part of the evening before.
 */
export function nightOf(day: string, time: string): string {
  return time < "06:00" ? addDays(day, -1) : day;
}
