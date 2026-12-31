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

/** The moment, in UTC, when it's this date and time ("HH:MM") in London. */
export function londonMoment(day: string, time: string): string {
  const asUtc = new Date(`${day}T${time}Z`);
  const london = londonTime(asUtc);
  const ahead = Date.parse(`${london.day}T${london.time}Z`) - asUtc.getTime();
  return new Date(asUtc.getTime() - ahead).toISOString();
}

/** The Monday of the week `day` is in. */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T00:00Z`).getUTCDay(); // Sunday is 0
  return addDays(day, -((weekday + 6) % 7));
}

/** The seven nights of the week starting on `monday`. */
export function weekNights(monday: string): string[] {
  return [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n));
}

/** Tonight in London. Until 6am, that's still the evening before. */
export function tonight(now = new Date()): string {
  const { day, time } = londonTime(now);
  return nightOf(day, time);
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});
const LONG_WEEKDAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  timeZone: "UTC",
});
const DAY_AND_MONTH = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** Writes 2027-03-05 as Fri 5 Mar. */
export function shortDate(day: string): string {
  const date = new Date(day);
  return `${WEEKDAY.format(date)} ${DAY_AND_MONTH.format(date)}`;
}

/** Writes 2027-03-05 as Friday 5 March 2027. */
export function longDate(day: string): string {
  return `${weekdayName(day)} ${LONG_DATE.format(new Date(day))}`;
}

/** Writes 2027-03-05 as Friday. */
export function weekdayName(day: string): string {
  return LONG_WEEKDAY.format(new Date(day));
}

/** Writes the week from 2027-03-01 as 1 to 7 March 2027. */
export function weekText(monday: string): string {
  const first = LONG_DATE.format(new Date(monday)).split(" ");
  const last = LONG_DATE.format(new Date(addDays(monday, 6))).split(" ");
  // The first date leaves out the month and year it shares with the last
  while (first.length > 1 && first.at(-1) === last[first.length - 1]) {
    first.pop();
  }
  return `${first.join(" ")} to ${last.join(" ")}`;
}
