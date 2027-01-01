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
  artists: { id: number; name: string; seen: boolean }[]; // headliner first
}

/** A past gig ready to save, without the parts that are kept as they are. */
export interface DiaryEntry {
  sourceId: string;
  night: string;
  venue: string;
  city: string | null;
  title: string | null;
  artists: Act[]; // headliner first
}

/** An artist on the bill, and whether the owner saw them. */
export interface Act {
  name: string;
  seen: boolean;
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
 * `missed` has the IDs of artists the owner didn't see.
 */
export function diaryEntry(
  { id, night, artists }: Gig,
  venue: Venue,
  missed: number[],
): DiaryEntry {
  return {
    sourceId: diarySourceId(id),
    night,
    venue: venue.name,
    city: null,
    title: null,
    artists: artists.map(({ id, name }) => ({
      name,
      seen: !missed.includes(id),
    })),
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
    artists: readActs(form),
  };
}

/**
 * The artists in the form, leaving out empty fields. Each "missed" field has
 * the place on the bill of someone the owner didn't see, counting from 0.
 */
function readActs(form: FormData): Act[] {
  const missed = new Set(form.getAll("missed").map(Number));
  return form
    .getAll("artist")
    .map((name, place) => ({
      name: String(name).trim(),
      seen: !missed.has(place),
    }))
    .filter(({ name }) => name);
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
 * everyone on the bill, or the headliner with the support. Anyone the owner
 * didn't see is listed apart, though a gig keeps its headliner's name.
 */
export function billing({ title, venue, artists }: DiaryGig): {
  name: string;
  others: string[];
  missed: string[];
} {
  const namesOf = (acts: Act[]) => acts.map(({ name }) => name);
  const missed = namesOf(artists.filter(({ seen }) => !seen));
  const others = (title ? artists : artists.slice(1)).filter(
    ({ seen }) => seen,
  );
  return {
    name: title ?? artists[0]?.name ?? venue,
    others: namesOf(others),
    missed,
  };
}
