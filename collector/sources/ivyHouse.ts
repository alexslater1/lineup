import { load } from "cheerio";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents, type SiteEvent } from "../siteGigs.ts";
import { dayIn } from "../siteText.ts";
import { paragraphsIn, supportIn } from "../support.ts";

const EVENTS_URL = "https://www.ivyhousenunhead.com/whats-on";

// The page is made of Squarespace lists, with their items in an attribute
interface ListSection {
  userItems?: ListItem[];
}

interface ListItem {
  title: string;
  description: string | null; // HTML, starting "Fri 5 Mar / 19:30 / £12"
  button?: { buttonText?: string; buttonLink?: string };
}

const DATE_LINE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2}) ([A-Z][a-z]{2})\b/;
const TIME = /\b\d{2}:\d{2}\b/;

// It's a community pub, with much more on than music
const NOT_MUSIC =
  /\b(?:workshop|book (?:fair|club)|film festival|comedy|stand-up)\b/i;

export async function readIvyHouse(): Promise<Listings> {
  return readWhatsOn(await fetchPage(EVENTS_URL));
}

export function readWhatsOn(html: string): Listings {
  const page = load(html);
  const events = page("[data-current-context]")
    .toArray()
    .map((section) => page(section).attr("data-current-context")!)
    .flatMap((json) => (JSON.parse(json) as ListSection).userItems ?? [])
    .flatMap((item) => eventFrom(item) ?? []);
  return readSiteEvents(events, "The Ivy House");
}

/** Null for something held every week, which has no date. */
function eventFrom({ title, description, button }: ListItem): SiteEvent | null {
  const [[about], ...rest] = [...paragraphsIn(description ?? ""), [""]];
  const date = about.match(DATE_LINE);
  if (!date) return null;
  const day = dayIn(date[0]);
  const isTicketLink = /\btickets?\b/i.test(button?.buttonText ?? "");
  return {
    id: `${day} ${title}`,
    title,
    day,
    doors: about.match(TIME)?.[0] ?? null,
    genres: [],
    price: about,
    status: "scheduled",
    pageUrl: EVENTS_URL,
    ticketUrl: (isTicketLink && button?.buttonLink) || null,
    support: supportIn(rest),
    notAGig: NOT_MUSIC.test([title, ...rest.flat()].join(" "))
      ? "not music"
      : null,
  };
}
