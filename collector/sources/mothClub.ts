import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents, type SiteEvent } from "../siteGigs.ts";

// What the venue's All Events page loads as it's scrolled. The page itself only
// has the 50 shows added last.
const SHOWS_URL =
  "https://mothclub.co.uk/_api/v0/thumbnails/mothclubhackney?set_id=38627834";
const PAGE_SIZE = 50;

export interface MothShow {
  id: number;
  url: string;
  title_no_html: string; // "Pale Kites Night Bus Fri 5 Mar 2027"
  /**
   * "Pale Kites + Night Bus at MOTH Club, Hackney, London, Fri 5 Mar 2027.
   * Indie, folk. Doors 7:30pm. With Tin Lark. Old Trades..." It's cut short
   * with dots, and is sometimes empty.
   */
  excerpt: string;
}

const DATE =
  /\s*\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2} [A-Z][a-z]{2} \d{4})\b.*$/;
const ABOUT =
  /^(?<bill>.+?) at MOTH Club, Hackney, London, [^.]+\.(?: (?!Doors)(?<genres>[^.]+)\.)?/;
const DOORS = /\bDoors (\d{1,2})(?:[:.](\d{2}))?(am|pm)\b/;
const SUPPORT = /\. With (.+?)\.(?:\s|$)/;

const LATE = "22:00"; // only club nights open their doors after this

export async function readMothClub(): Promise<Listings> {
  const shows: MothShow[] = [];
  let page: MothShow[];
  do {
    const query = `&offset=${shows.length}&limit=${PAGE_SIZE}`;
    page = JSON.parse(await fetchPage(SHOWS_URL + query)) as MothShow[];
    shows.push(...page);
  } while (page.length === PAGE_SIZE);
  return readShows(shows);
}

export function readShows(shows: MothShow[]): Listings {
  return readSiteEvents(shows.map(eventFrom), "MOTH Club");
}

function eventFrom(show: MothShow): SiteEvent {
  const about = show.excerpt.match(ABOUT)?.groups;
  const genres = about?.genres?.split(/,\s*/) ?? [];
  const doors = doorsIn(show.excerpt);
  const pageUrl = `https://mothclub.co.uk/${show.url}`;
  return {
    id: String(show.id),
    title: about?.bill ?? show.title_no_html.replace(DATE, ""),
    day: dayIn(show.title_no_html),
    doors,
    genres,
    price: "",
    status: "scheduled",
    pageUrl,
    ticketUrl: pageUrl,
    support: supportIn(show.excerpt),
    notAGig: whyLeftOut(genres, doors),
  };
}

function dayIn(title: string): string | null {
  const date = title.match(DATE)?.[1];
  return date ? new Date(`${date} UTC`).toISOString().slice(0, 10) : null;
}

function doorsIn(excerpt: string): string | null {
  const match = excerpt.match(DOORS);
  if (!match) return null;
  const [, hour, minutes = "00", half] = match;
  const hours = (Number(hour) % 12) + (half === "pm" ? 12 : 0);
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function supportIn(excerpt: string): string[] {
  // The last sentence could end part way through a name when it's cut short
  const whole = excerpt.endsWith("...")
    ? excerpt.slice(0, excerpt.lastIndexOf(". ") + 1)
    : excerpt;
  return whole.match(SUPPORT)?.[1].split(/,\s*/) ?? [];
}

function whyLeftOut(genres: string[], doors: string | null): string | null {
  if (genres.some((genre) => /\bcomedy\b/i.test(genre))) return "not music";
  if (genres.some((genre) => /\bnight$/i.test(genre))) return "club night";
  return doors && doors >= LATE ? "club night" : null;
}
