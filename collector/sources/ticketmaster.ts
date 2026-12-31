import { nightOf } from "../../src/lib/dates.ts";
import type { Gig, GigArtist, GigStatus, LeftOut, Listings } from "../gig.ts";
import { matchKey } from "../names.ts";
import { TRIBUTE, whyNotAGig } from "../notGigs.ts";
import { actsInTitle } from "../title.ts";

const EVENTS_URL = "https://app.ticketmaster.com/discovery/v2/events.json";
const PAGE_SIZE = 200; // the most it allows
const REQUEST_GAP = 250; // milliseconds, as it allows five requests a second

// Packages sold beside the gig's own tickets, as separate listings
const TICKET_EXTRA =
  /\bvip\b|\bpremium (?:tickets?|packages?)\b|\bno ticket included\b|\bmulti-day event\b|\b\d day ticket\b/i;

export interface TicketmasterClassification {
  segment?: { name?: string };
  genre?: { name?: string };
  subGenre?: { name?: string };
  type?: { name?: string };
  subType?: { name?: string };
}

export interface TicketmasterAttraction {
  name?: string;
  classifications?: TicketmasterClassification[];
  externalLinks?: Record<string, { url?: string }[] | undefined>;
}

export interface TicketmasterEvent {
  id: string;
  name: string;
  url: string;
  dates: {
    start: {
      localDate?: string;
      localTime?: string;
      dateTime?: string;
      dateTBA?: boolean;
      dateTBD?: boolean;
    };
    status?: { code?: string };
  };
  classifications?: TicketmasterClassification[];
  _embedded?: { attractions?: TicketmasterAttraction[] };
}

interface EventsPage {
  _embedded?: { events?: TicketmasterEvent[] };
  page: { totalPages: number };
}

export async function readVenue(
  venueIds: string[],
  apiKey: string,
): Promise<Listings> {
  return readEvents(await fetchEvents(venueIds, apiKey));
}

/** Every upcoming event at a venue, music or not. */
export async function fetchEvents(
  venueIds: string[],
  apiKey: string,
): Promise<TicketmasterEvent[]> {
  const events: TicketmasterEvent[] = [];
  let totalPages = 1;
  for (let page = 0; page < totalPages; page++) {
    const query = new URLSearchParams({
      venueId: venueIds.join(","),
      sort: "date,asc",
      size: String(PAGE_SIZE),
      page: String(page),
      apikey: apiKey,
    });
    await nextTurn();
    const response = await fetch(`${EVENTS_URL}?${query}`, {
      headers: { "User-Agent": "gigs-finder/0.1" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`Ticketmaster answered ${response.status}`);
    }
    const body = (await response.json()) as EventsPage;
    events.push(...(body._embedded?.events ?? []));
    totalPages = body.page.totalPages;
  }
  return events;
}

let nextStart = 0;

/** Spaces requests out, even when several venues are read at once. */
async function nextTurn(): Promise<void> {
  const now = Date.now();
  const start = Math.max(now, nextStart);
  nextStart = start + REQUEST_GAP;
  await new Promise((resolve) => setTimeout(resolve, start - now));
}

/** Sorts a venue's events into gigs and the listings to leave out. */
export function readEvents(events: TicketmasterEvent[]): Listings {
  const gigs: Gig[] = [];
  const leftOut: LeftOut[] = [];
  for (const event of events) {
    const { localDate, localTime, dateTBA, dateTBD } = event.dates.start;
    const title = event.name.trim();
    if (!localDate || dateTBA || dateTBD) {
      leftOut.push({ night: null, title, reason: "no date yet" });
      continue;
    }
    const night = localTime ? nightOf(localDate, localTime) : localDate;
    const reason = whyLeftOut(event);
    if (reason) {
      leftOut.push({ night, title, reason });
      continue;
    }
    gigs.push({
      sourceId: event.id,
      night,
      startsAt: event.dates.start.dateTime ?? null,
      title,
      genre: genreOf(event),
      priceFrom: null, // it never gives one
      priceTo: null,
      status: statusOf(event),
      ticketUrl: event.url,
      artists: artistsOf(event),
    });
  }
  return mergeRepeats(gigs, leftOut);
}

function whyLeftOut(event: TicketmasterEvent): string | null {
  const { segment, genre } = event.classifications?.[0] ?? {};
  // Some bands' gigs have no segment, so only a different one rules it out
  if (segment?.name && !["Music", "Undefined"].includes(segment.name)) {
    return "not music";
  }
  if (genre?.name === "Theatre" || genre?.name === "Comedy") return "not music";

  const reason = whyNotAGig(event.name);
  if (reason) return reason;

  const acts = actsOf(event);
  // Most of the bill, as one act among several can be called one by mistake
  if (acts.filter(isTribute).length > acts.length / 2) return "tribute act";
  if (
    acts.length <= 1 &&
    (TRIBUTE.test(event.name) || subTypeOf(event) === "Tribute Band")
  ) {
    return "tribute act";
  }
  if (acts.length > 0 && acts.every(isDj)) return "DJ set";
  if (subTypeOf(event) === "Party/Gala") return "club night";
  return null;
}

/** The attractions that are artists, not the venue, a festival or a promoter. */
function actsOf(event: TicketmasterEvent): TicketmasterAttraction[] {
  const seen = new Set<string>();
  return (event._embedded?.attractions ?? []).filter((attraction) => {
    const name = attraction.name?.trim();
    if (!name || seen.has(matchKey(name))) return false;
    seen.add(matchKey(name));
    return (
      attraction.classifications?.[0]?.type?.name !== "Venue Based" &&
      !["Festival", "Fan Experiences"].includes(subTypeOf(attraction) ?? "") &&
      !/ (?:presents|concerts|showcase|festival)$/i.test(name)
    );
  });
}

function artistsOf(event: TicketmasterEvent): GigArtist[] {
  const acts = actsOf(event);
  if (acts.length === 0) {
    return actsInTitle(event.name).map((name) => ({
      name,
      spotifyId: null,
      youtubeUrl: null,
      instagramUrl: null,
    }));
  }
  return acts.map(({ name, externalLinks }) => ({
    name: name!.trim(),
    spotifyId: spotifyArtistId(externalLinks?.spotify?.[0]?.url),
    youtubeUrl: externalLinks?.youtube?.[0]?.url ?? null,
    instagramUrl: externalLinks?.instagram?.[0]?.url ?? null,
  }));
}

/** Null for the links that go to an album, a playlist or somewhere else. */
function spotifyArtistId(url: string | undefined): string | null {
  const match = url?.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-\w+\/)?artist\/(\w{22})\b/,
  );
  return match?.[1] ?? null;
}

function subTypeOf(item: {
  classifications?: TicketmasterClassification[];
}): string | undefined {
  return item.classifications?.[0]?.subType?.name;
}

function isTribute(act: TicketmasterAttraction): boolean {
  return subTypeOf(act) === "Tribute Band" || TRIBUTE.test(act.name!);
}

function isDj(act: TicketmasterAttraction): boolean {
  return subTypeOf(act) === "DJ" || /^dj /i.test(act.name!);
}

/**
 * The main genre only. The finer one is often a stand-in: most dance acts are
 * "Amapiano" and most metal bands "Nu-Metal".
 */
function genreOf(event: TicketmasterEvent): string | null {
  const name = event.classifications?.[0]?.genre?.name;
  if (!name || ["Undefined", "Other", "Music"].includes(name)) return null;
  return name;
}

function statusOf(event: TicketmasterEvent): GigStatus {
  switch (event.dates.status?.code) {
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "postponed":
      return "postponed";
    case "rescheduled":
      return "rescheduled";
    default:
      return "scheduled"; // on sale or off sale
  }
}

/**
 * Ticketmaster can list one gig twice, once for each site that sells it, or a
 * matinee and an evening show. Keeps the listing with the most artists. A VIP
 * package is kept only when it's the sole listing for that night.
 */
function mergeRepeats(gigs: Gig[], leftOut: LeftOut[]): Listings {
  const kept: Gig[] = [];
  const repeats: LeftOut[] = [];
  const bestFirst = gigs.toSorted(
    (a, b) =>
      Number(a.status === "cancelled") - Number(b.status === "cancelled") ||
      Number(TICKET_EXTRA.test(a.title)) - Number(TICKET_EXTRA.test(b.title)) ||
      b.artists.length - a.artists.length ||
      (a.sourceId < b.sourceId ? -1 : 1),
  );
  for (const gig of bestFirst) {
    if (kept.some((other) => isSameGig(gig, other))) {
      const { night, title } = gig;
      const reason = TICKET_EXTRA.test(title) ? "ticket extra" : "listed twice";
      repeats.push({ night, title, reason });
    } else {
      kept.push(gig);
    }
  }
  return {
    gigs: kept.sort((a, b) => a.night.localeCompare(b.night)),
    leftOut: [...leftOut, ...repeats],
  };
}

function isSameGig(a: Gig, b: Gig): boolean {
  if (a.night !== b.night) return false;
  const names = new Set(a.artists.map(({ name }) => matchKey(name)));
  return b.artists.some(({ name }) => names.has(matchKey(name)));
}
