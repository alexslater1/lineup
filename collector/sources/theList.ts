import { load } from "cheerio";
import { THE_LIST } from "../../src/lib/gigs.ts";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";
import type { SiteVenue } from "../venues.ts";

const SITE = "https://list.co.uk";

// "Dance" is dance music, not ballet
const MUSIC = /^(?:music|dance)$/i;

// Record shops hold talks and signings too, often with the same artists
const PERFORMANCE = /\b(?:live|stripped back|acoustic|performance)\b/i;
const NO_PERFORMANCE = /\bin conversation\b|\bsigning\b/i;

// "Pale Kites: Stripped Back + Signing", "Pale Kites EP Show"
const FORMAT =
  /:\s+(?:solo |in-?store )?(?:live|stripped back|acoustic|performance)\b.*$|\s+ep show$/i;

// Often only the description gives these away
const CLUB_NIGHT =
  /\bclub night\b|\bextended set\b|\bresident (?:[^.]+ )?(?:djs?|selectors)\b/i;
const LISTENING_PARTY = /\blistening party\b/i;

/**
 * How to read a venue from its page on The List, which gave permission for
 * about ten venues, once a day each, with a credit and a link to every event.
 * That's for the date, venue and artists, so nothing else is taken.
 */
export function onTheList(
  slug: string,
  venueName: string,
): Pick<SiteVenue, "source" | "readSite"> {
  return {
    source: THE_LIST,
    readSite: async () =>
      readListPage(await fetchPage(`${SITE}/venues/${slug}`), slug, venueName),
  };
}

/**
 * Reads the soonest 12 events, which is all the page holds. The rest come from
 * a request that The List's robots.txt rules out.
 */
export function readListPage(
  html: string,
  slug: string,
  venueName: string,
): Listings {
  const page = load(html);
  const events = page("#venue-events article")
    .toArray()
    .map((element) => {
      const event = page(element);
      const link = event.find("h2 a");
      const url = new URL(link.attr("href")!, SITE);
      const title = link.text().trim();
      const category = event.find('a[href*="/category/"]').text().trim();
      const day = event.find("time").attr("datetime") ?? null;
      return {
        // An event's address is the same for every date and venue on a tour
        id: `${slug} ${day} ${url.pathname}`,
        title: title.replace(FORMAT, ""),
        day,
        doors: null,
        genres: [],
        price: "",
        status: "scheduled" as const,
        pageUrl: url.href,
        ticketUrl: null,
        support: [],
        notAGig: whyNotAGig(title, category, event.children("p").text()),
      };
    });
  return readSiteEvents(events, venueName);
}

function whyNotAGig(
  title: string,
  category: string,
  description: string,
): string | null {
  if (!MUSIC.test(category)) return "not music";
  if (NO_PERFORMANCE.test(title) && !PERFORMANCE.test(title)) {
    return "talk or signing";
  }
  if (LISTENING_PARTY.test(description)) return "listening party";
  return CLUB_NIGHT.test(description) ? "club night" : null;
}
