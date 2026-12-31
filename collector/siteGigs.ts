import { londonMoment, nightOf, tonight } from "../src/lib/dates.ts";
import { matchKey } from "../src/lib/names.ts";
import type { Gig, GigStatus, LeftOut, Listings } from "./gig.ts";
import { TRIBUTE, whyNotAGig } from "./notGigs.ts";
import { mergeRepeats } from "./repeats.ts";
import { actsInBill, LAST_AND, tidyTitle } from "./title.ts";

/** Only club nights open their doors this late. */
export function isClubHours(doors: string): boolean {
  return doors >= "22:00";
}

/** An event as a venue's own site gives it. */
export interface SiteEvent {
  id: string;
  title: string;
  day: string | null; // in London, "YYYY-MM-DD"
  doors: string | null; // "HH:MM"
  genres: string[];
  price: string; // as written, or empty
  status: GigStatus;
  pageUrl: string;
  ticketUrl: string | null; // null when it's only on the page
  support: string[]; // acts that aren't in the title
  notAGig: string | null; // why, when the site's own labels say so
}

/**
 * Sorts the events on a venue's own site into gigs and the listings to leave
 * out. Fails if none are coming up, as the page has probably changed.
 */
export function readSiteEvents(
  events: SiteEvent[],
  venueName: string,
  { canBeEmpty = false } = {},
): Listings {
  const gigs: Gig[] = [];
  const leftOut: LeftOut[] = [];
  const today = tonight();
  for (const event of events) {
    const { day, doors } = event;
    const title = tidyTitle(event.title, venueName);
    if (!day) {
      leftOut.push({ night: null, title, reason: "no date yet" });
      continue;
    }
    const night = doors ? nightOf(day, doors) : day;
    if (night < today) continue;
    const reason =
      event.notAGig ??
      whyNotAGig(title) ??
      (TRIBUTE.test(title) ? "tribute act" : null);
    if (reason) {
      leftOut.push({ night, title, reason });
      continue;
    }
    gigs.push({
      sourceId: event.id,
      night,
      startsAt: doors && londonMoment(day, doors),
      isDoorsTime: true,
      title,
      genre: genreFrom(event.genres),
      ...pricesIn(event.price),
      status: statusOf(event),
      ticketUrl: linkFrom(event.ticketUrl) ?? event.pageUrl,
      artists: artistsOf(title, event.support),
      spotifyTrackId: null,
    });
  }
  if (!canBeEmpty && ![...gigs, ...leftOut].some(({ night }) => night)) {
    throw new Error("No events were found, so the site may have changed");
  }
  const listings = mergeRepeats(gigs, leftOut);
  return { ...listings, gigs: withOwnIds(listings.gigs) };
}

/** Adds the night to an ID that several gigs share, as a run can have one page. */
function withOwnIds(gigs: Gig[]): Gig[] {
  const isShared = (id: string) =>
    gigs.filter(({ sourceId }) => sourceId === id).length > 1;
  return gigs.map((gig) =>
    isShared(gig.sourceId)
      ? { ...gig, sourceId: `${gig.sourceId} ${gig.night}` }
      : gig,
  );
}

function artistsOf(title: string, support: string[]): Gig["artists"] {
  const inSupport = new Set(support.map(matchKey));
  const inTitle = actsInBill(title).flatMap((act) => {
    // "Pale Kites & Night Bus" is two acts if the page names each of them
    const names = act.split(LAST_AND);
    return names.every((name) => inSupport.has(matchKey(name))) ? names : [act];
  });
  const names = new Map<string, string>();
  for (const name of [...inTitle, ...support]) {
    if (!names.has(matchKey(name))) names.set(matchKey(name), name);
  }
  return [...names.values()].map((name) => ({
    name,
    spotifyId: null,
    youtubeUrl: null,
    instagramUrl: null,
  }));
}

function statusOf({ status, title }: SiteEvent): GigStatus {
  if (status !== "scheduled") return status;
  if (/\bcancell?ed\b/i.test(title)) return "cancelled";
  if (/\bpostponed\b/i.test(title)) return "postponed";
  if (/\b(?:rescheduled|new date)\b/i.test(title)) return "rescheduled";
  return "scheduled";
}

// Labels that sites mix in with their genres
const NOT_A_GENRE =
  /^(?:mixed|band|(?:vinyl )?dj|party|piano|\d0['’]?s|new years?|christmas|valentines)$/i;

/** The first three, as some sites tick every box. */
function genreFrom(labels: string[]): string | null {
  const genres = labels.filter((label) => label && !NOT_A_GENRE.test(label));
  return genres.slice(0, 3).join(", ") || null;
}

const PRICE =
  /£\s*(\d+(?:\.\d{1,2})?)(?:\s*\+\s*£\s*(\d+(?:\.\d{1,2})?)\s*(?:booking\s+)?fee)?|\bfree\b/gi;

/** Reads "£11.00 + £1.10 fee", "£10 – £12.50" or "Free". */
export function pricesIn(text: string): Pick<Gig, "priceFrom" | "priceTo"> {
  const prices = [...text.matchAll(PRICE)].map(([, price = "0", fee = "0"]) =>
    Math.round((Number(price) + Number(fee)) * 100),
  );
  if (prices.length === 0) return { priceFrom: null, priceTo: null };
  return { priceFrom: Math.min(...prices), priceTo: Math.max(...prices) };
}

// Added by whoever shared the link, and nothing to do with the tickets
const TRACKING = /^(?:utm_|_branch_|fbclid$|aff$|sharer(?:_id)?$)/;

/** A link to a web page, or null if it's anything else. */
function linkFrom(text: string | null): string | null {
  if (!text || !URL.canParse(text)) return null;
  const link = new URL(text);
  if (!["https:", "http:"].includes(link.protocol)) return null;
  for (const name of [...link.searchParams.keys()]) {
    if (TRACKING.test(name)) link.searchParams.delete(name);
  }
  return link.href;
}
