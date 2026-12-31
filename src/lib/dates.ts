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

const LONDON_CLOCK = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/London",
  dateStyle: "short",
  timeStyle: "short",
}); // Swedish style is "2027-03-05 19:00"

/** The date and time ("HH:MM") in London at a given moment. */
export function londonTime(moment: Date): { day: string; time: string } {
  const [day, time] = LONDON_CLOCK.format(moment).split(" ");
  return { day, time };
}
