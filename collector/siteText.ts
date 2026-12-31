import { addDays, shortDate, tonight } from "../src/lib/dates.ts";

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MONTH = `\\b(${MONTHS.join("|")})[a-z]*\\b`;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;
const SLASHED = /\b(\d{2})\/(\d{2})\/(\d{4})\b/;
// "Fri 5 Mar", "Fri.05.Mar.27", "5th March 2027" or "5–6 March", which starts
// on the 5th
const DAY_FIRST = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[–-]\\s*\\d{1,2})?,?[\\s.]+${MONTH}`,
  "i",
);
const MONTH_FIRST = new RegExp(`${MONTH}\\s+(\\d{1,2})\\b`, "i");
const YEAR = /\b20\d{2}\b/;
const WEEKDAY = /\b(?:mon|tue|wed|thu|fri|sat|sun)/i;

/**
 * The first date in a site's text, as "YYYY-MM-DD". Without a year, it's the
 * one nearest to now that falls on the weekday given. Without a weekday
 * either, it's the next one, or one in the last month.
 */
export function dayIn(text: string): string | null {
  const iso = text.match(ISO_DAY)?.[0];
  if (iso) return iso;
  const slashed = text.match(SLASHED);
  if (slashed) return `${slashed[3]}-${slashed[2]}-${slashed[1]}`;

  const [, date, month] =
    text.match(DAY_FIRST) ?? swapped(text.match(MONTH_FIRST)) ?? [];
  if (!date) return null;
  const monthNumber = MONTHS.indexOf(month.toLowerCase()) + 1;
  const inYear = (year: number | string) =>
    `${year}-${String(monthNumber).padStart(2, "0")}-${date.padStart(2, "0")}`;

  const year = text.match(YEAR)?.[0];
  if (year) return inYear(year);
  const weekday = text.match(WEEKDAY)?.[0].toLowerCase();
  const thisYear = Number(tonight().slice(0, 4));
  const days = [thisYear, thisYear + 1, thisYear - 1]
    .map(inYear)
    .filter((day) => !Number.isNaN(Date.parse(day)));
  const day = weekday
    ? days.find((day) => shortDate(day).slice(0, 3).toLowerCase() === weekday)
    : days.toSorted().find((day) => day >= addDays(tonight(), -31));
  return day ?? null;
}

function swapped(match: RegExpMatchArray | null): string[] | null {
  return match && [match[0], match[2], match[1]];
}

// Not the "19.04" in "£19.04"
const TIME =
  /(?<![£\d.])([01]?\d|2[0-3])(?:[:.](\d{2})(?:\s*(am|pm)\b)?|\s*(am|pm)\b)/i;

/** The first time in a site's text, as "HH:MM". */
export function timeIn(text: string): string | null {
  const match = text.match(TIME);
  if (!match) return null;
  const [, hour, minutes = "00", half = match[4]] = match;
  // "7.15" alone is in the evening, as a 24-hour clock would say "07.15"
  const isEvening = half ? half.toLowerCase() === "pm" : hour.length === 1;
  const hours = half || isEvening ? Number(hour) % 12 : Number(hour);
  return `${String(hours + (isEvening ? 12 : 0)).padStart(2, "0")}:${minutes}`;
}
