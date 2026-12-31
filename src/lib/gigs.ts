import {
  londonTime,
  longDate,
  shortDate,
  tonight,
  weekdayName,
} from "./dates.ts";

export interface Venue {
  id: string;
  name: string;
  listingsUrl: string;
  listed: boolean; // false once it's only kept for a marked gig
  collected: boolean; // false if it's only a link, with gigs added by hand
  lastReadAt: string | null; // null until its gigs are first collected
}

/** The source of gigs from list.co.uk, which has to be credited. */
export const THE_LIST = "the-list";

/** The owner's choice of Spotify page, with no ID if the artist isn't there. */
export interface ChosenPage {
  spotifyId: string | null;
}

export interface Artist {
  id: number;
  name: string;
  spotifyId: string | null;
  spotifyIsGuess: boolean; // matched by name alone
  chosenPage: ChosenPage | null; // wins over spotifyId
  youtubeUrl: string | null;
  instagramUrl: string | null;
}

export interface Gig {
  id: number;
  venueId: string;
  source: string; // BY_HAND in gigEntry.ts for one added by hand
  sourceId: string;
  night: string; // "YYYY-MM-DD"
  startsAt: string | null; // null when only the date is known
  title: string;
  genre: string | null;
  priceFrom: number | null; // pence, with fees
  priceTo: number | null;
  status: "scheduled" | "rescheduled" | "postponed" | "cancelled";
  movedFrom: string | null;
  ticketUrl: string | null; // only missing from gigs added by hand
  listed: boolean; // false once it has gone from its source, or has passed
  artists: Artist[]; // headliner first
}

export interface VenueWeek {
  venue: Venue;
  gigs: Gig[];
}

/**
 * Each venue's gigs from `first` to `last`, with the venues in name order. One
 * no longer listed is left out unless it has a gig then.
 */
export function gigsByVenue(
  venues: Venue[],
  gigs: Gig[],
  first: string,
  last: string,
): VenueWeek[] {
  const shown = gigs.filter(({ night }) => night >= first && night <= last);
  return venuesByName(venues)
    .map((venue) => ({
      venue,
      gigs: shown.filter(({ venueId }) => venueId === venue.id),
    }))
    .filter(({ venue, gigs }) => venue.listed || gigs.length > 0);
}

/** Venues in name order, ignoring a "The" at the start. */
export function venuesByName(venues: Venue[]): Venue[] {
  return venues.toSorted((a, b) =>
    sortName(a).localeCompare(sortName(b), "en"),
  );
}

function sortName({ name }: Venue): string {
  return name.replace(/^The /, "");
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * When a venue's gigs were last collected, if that's over a week ago. Nothing
 * for one that's only a link, as its gigs never are.
 */
export function staleText(
  { collected, lastReadAt }: Venue,
  now = new Date(),
): string | null {
  if (!collected) return null;
  if (!lastReadAt) return "Not updated yet";
  const lastRead = new Date(lastReadAt);
  if (now.getTime() - lastRead.getTime() <= WEEK_MS) return null;
  return `Not updated since ${shortDate(londonTime(lastRead).day)}`;
}

/** The date and time a gig starts, with the night if that's the day before. */
export function whenText({ night, startsAt }: Gig): string {
  if (!startsAt) return `${longDate(night)}, time not listed`;
  const { day, time } = londonTime(new Date(startsAt));
  const start = `${longDate(day)}, ${time}`;
  return day === night ? start : `${start} (${weekdayName(night)} night)`;
}

/** What a ticket costs, or null if the listing doesn't say. */
export function priceText({ priceFrom, priceTo }: Gig): string | null {
  if (priceFrom === null) return null;
  if (priceTo === null || priceTo === priceFrom) return pounds(priceFrom);
  return `${pounds(priceFrom)} to ${pounds(priceTo)}`;
}

/** The words for a gig's link, which credits The List for its own page. */
export function linkText({ source }: Gig): string {
  return source === THE_LIST ? "Listed by The List" : "See tickets";
}

function pounds(pence: number): string {
  if (pence === 0) return "Free";
  return `£${(pence / 100).toFixed(pence % 100 === 0 ? 0 : 2)}`;
}

/** How a gig has changed since it was first listed, or null if it hasn't. */
export function changeText(
  { status, movedFrom, listed, night }: Gig,
  today = tonight(),
): string | null {
  if (status === "cancelled") return "Cancelled";
  // Every listing goes once its night is over, so that isn't a change
  if (!listed && night >= today) return "No longer listed";
  if (status === "postponed") return "Postponed";
  if (movedFrom) return `Moved from ${shortDate(movedFrom)}`;
  return status === "rescheduled" ? "Rescheduled" : null;
}
