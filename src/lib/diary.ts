import type { Gig, Venue } from "./gigs.ts";
import { matchKey } from "./names.ts";

export interface DiaryGig {
  id: number;
  night: string; // "YYYY-MM-DD"
  venue: string;
  city: string | null;
  title: string | null; // only for a festival
  rating: number | null; // 1 to 10
  setlistUrl: string | null;
  artists: { id: number; name: string }[]; // headliner first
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
export function diaryEntry({ id, night, artists }: Gig, venue: Venue) {
  return {
    sourceId: diarySourceId(id),
    night,
    venue: venue.name,
    artists: artists.map(({ name }) => ({ name, matchName: matchKey(name) })),
  };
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
