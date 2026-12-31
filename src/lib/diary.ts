import { readArtists } from "./gigEntry.ts";
import type { Gig, Venue } from "./gigs.ts";
import { matchKey } from "./names.ts";

export interface DiaryGig {
  id: number;
  sourceId: string;
  night: string; // "YYYY-MM-DD"
  venue: string;
  city: string | null;
  title: string | null; // only for a festival
  rating: number | null; // 1 to 10
  setlistUrl: string | null;
  note?: string | null; // only loaded for the owner
  artists: { id: number; name: string }[]; // headliner first
}

/** A past gig ready to save, without the parts that are kept as they are. */
export interface DiaryEntry {
  sourceId: string;
  night: string;
  venue: string;
  city: string | null;
  title: string | null;
  artists: string[]; // headliner first
}

/** What the owner thought of a gig. Either part can be left out. */
export interface Review {
  rating: number | null; // 1 to 10
  note: string | null;
}

export interface DiaryYear {
  year: string;
  gigs: DiaryGig[];
}

/** The source ID in the diary of a gig that came from the calendar. */
export function diarySourceId(gigId: number): string {
  return `lineup:${gigId}`;
}

/**
 * A gig from the calendar, ready to save in the diary. It's only the night,
 * venue and artists, as Ticketmaster's details can't be kept after the date.
 */
export function diaryEntry(
  { id, night, artists }: Gig,
  venue: Venue,
): DiaryEntry {
  return {
    sourceId: diarySourceId(id),
    night,
    venue: venue.name,
    city: null,
    title: null,
    artists: artists.map(({ name }) => name),
  };
}

/** Reads the form for adding or correcting a past gig. */
export function readDiaryForm(form: FormData, sourceId: string): DiaryEntry {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  return {
    sourceId,
    night: text("night"),
    venue: text("venue"),
    city: text("city") || null,
    title: text("title") || null,
    artists: readArtists(text("artists")),
  };
}

/** Reads the rating and note from the same form. */
export function readReview(form: FormData): Review {
  return {
    rating: Number(form.get("rating")) || null,
    note: String(form.get("note") ?? "").trim() || null,
  };
}

/**
 * Venue names to suggest, in alphabetical order. One spelled two ways is
 * suggested as it was first given.
 */
export function venueSuggestions(names: string[]): string[] {
  const byKey = new Map<string, string>();
  for (const name of names) {
    const key = matchKey(name);
    if (!byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "en-GB"));
}

/** Writes a count with its noun, as in "1 gig" or "3 gigs". */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Gigs in date order, split by the year they were in. */
export function groupByYear(gigs: DiaryGig[]): DiaryYear[] {
  const years: DiaryYear[] = [];
  for (const gig of gigs) {
    const year = gig.night.slice(0, 4);
    const current = years.at(-1);
    if (current?.year === year) current.gigs.push(gig);
    else years.push({ year, gigs: [gig] });
  }
  return years;
}

/**
 * What to call a gig and who else to list under it: a festival's name with
 * everyone on the bill, or the headliner with the support.
 */
export function billing({ title, venue, artists }: DiaryGig): {
  name: string;
  others: string[];
} {
  const names = artists.map(({ name }) => name);
  if (title) return { name: title, others: names };
  const [headliner = venue, ...supports] = names;
  return { name: headliner, others: supports };
}
