import { londonTime, nightOf } from "../../src/lib/dates.ts";
import type { Gig, GigArtist, GigStatus, LeftOut, Listings } from "../gig.ts";
import { matchKey } from "../../src/lib/names.ts";
import { spotifyIdIn } from "../../src/lib/spotify.ts";
import { TRIBUTE, whyNotAGig } from "../notGigs.ts";
import { actsInTitle, isPlaceholder } from "../title.ts";

const EVENTS_URL = "https://partners-endpoint.dice.fm/api/v2/events";

// The most it returns, with no second page. They come in date order, so a
// longer list would only lose the gigs furthest away.
const PAGE_SIZE = 100;

// The times of the night, listed among the acts
const NOT_AN_ACT = /^(?:doors(?: open)?|curfew)$/i;

export interface DiceEvent {
  id: string;
  name: string;
  url: string;
  date: string; // UTC
  venue: string;
  type_tags: string[]; // "music:gig", "music:dj", "culture:film"
  flags: string[];
  artists: string[];
  lineup: { details: string }[];
  spotify_tracks: { open_url: string }[]; // one at most
  ticket_types: { price: { total: number }; sold_out: boolean }[];
}

interface WidgetSettings {
  apiKey: string;
  venues?: string[];
  promoters?: string[];
}

/** Every upcoming event in the DICE widget on a venue's listings page. */
export async function fetchEvents(listingsUrl: string): Promise<DiceEvent[]> {
  const page = await get(listingsUrl);
  const { apiKey, venues, promoters } = widgetSettings(await page.text());
  const query = new URLSearchParams({
    "page[size]": String(PAGE_SIZE),
    types: "linkout,event",
  });
  venues?.forEach((name) => query.append("filter[venues][]", name));
  promoters?.forEach((name) => query.append("filter[promoters][]", name));

  const response = await get(`${EVENTS_URL}?${query}`, { "x-api-key": apiKey });
  const body = (await response.json()) as { data: DiceEvent[] };
  return body.data;
}

async function get(
  url: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  const response = await fetch(url, {
    headers: { "User-Agent": "gigs-finder/0.1", ...headers },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} answered ${response.status}`);
  }
  return response;
}

function widgetSettings(html: string): WidgetSettings {
  const settings = html.match(
    /DiceEventListWidget\.create\(\s*(\{[\s\S]*?\})\s*\)/,
  );
  if (!settings) throw new Error("The page has no DICE widget");
  return JSON.parse(settings[1]) as WidgetSettings;
}

/** Sorts a venue's events into gigs and the listings to leave out. */
export function readEvents(events: DiceEvent[], diceName: string): Listings {
  const gigs: Gig[] = [];
  const leftOut: LeftOut[] = [];
  for (const event of events) {
    const { day, time } = londonTime(new Date(event.date));
    const night = nightOf(day, time);
    const title = event.name.trim();
    // A promoter's widget can include gigs it puts on elsewhere
    const reason =
      event.venue === diceName ? whyLeftOut(event) : "at another venue";
    if (reason) {
      leftOut.push({ night, title, reason });
      continue;
    }
    gigs.push({
      sourceId: event.id,
      night,
      startsAt: event.date,
      title,
      genre: null, // DICE has one, but wasn't asked if it could be shown
      ...pricesOf(event),
      status: statusOf(event),
      ticketUrl: event.url,
      artists: artistsOf(event),
      spotifyTrackId: spotifyIdIn(event.spotify_tracks[0]?.open_url, "track"),
    });
  }
  return { gigs, leftOut };
}

function whyLeftOut({ name, type_tags }: DiceEvent): string | null {
  if (type_tags.length > 0 && !type_tags.includes("music:gig")) {
    if (type_tags.includes("music:dj")) return "DJ set";
    if (type_tags.includes("music:party")) return "club night";
    return "not music";
  }
  return whyNotAGig(name) ?? (TRIBUTE.test(name) ? "tribute act" : null);
}

/**
 * Some acts are only in the artist list and some only in the running order,
 * which can start or end with the headliner. The title has the best order.
 */
function artistsOf({ name: title, artists, lineup }: DiceEvent): GigArtist[] {
  const acts = new Map<string, string>();
  for (const listed of [...artists, ...lineup.map(({ details }) => details)]) {
    const name = listed.trim();
    if (NOT_AN_ACT.test(name) || isPlaceholder(name)) continue;
    if (!acts.has(matchKey(name))) acts.set(matchKey(name), name);
  }

  const titleKey = matchKey(title);
  const placeInTitle = (key: string) => {
    const place = titleKey.indexOf(key);
    return place === -1 ? titleKey.length : place;
  };
  const names = [...acts]
    .sort(([a], [b]) => placeInTitle(a) - placeInTitle(b))
    .map(([, name]) => name);

  return (names.length > 0 ? names : actsInTitle(title)).map((name) => ({
    name,
    spotifyId: null,
    youtubeUrl: null,
    instagramUrl: null,
  }));
}

/** What the tickets still on sale cost, or all of them once it's sold out. */
function pricesOf({
  ticket_types,
}: DiceEvent): Pick<Gig, "priceFrom" | "priceTo"> {
  const onSale = ticket_types.filter(({ sold_out }) => !sold_out);
  const prices = (onSale.length > 0 ? onSale : ticket_types).map(
    ({ price }) => price.total,
  );
  if (prices.length === 0) return { priceFrom: null, priceTo: null };
  return { priceFrom: Math.min(...prices), priceTo: Math.max(...prices) };
}

function statusOf({ flags }: DiceEvent): GigStatus {
  const changes = ["cancelled", "postponed", "rescheduled"] as const;
  return changes.find((change) => flags.includes(change)) ?? "scheduled";
}
