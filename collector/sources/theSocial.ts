import { load } from "cheerio";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";

const EVENTS_URL = "https://www.thesocial.com/events/";

// The page describes its events for search engines, in schema.org's format
interface SchemaItem {
  "@type"?: string;
}

interface SchemaEvent extends SchemaItem {
  name: string; // HTML
  url: string;
  startDate: string; // "2027-03-05T19:00", in London
}

export async function readTheSocial(): Promise<Listings> {
  return readEventsPage(await fetchPage(EVENTS_URL));
}

export function readEventsPage(html: string): Listings {
  const page = load(html);
  const events = page('script[type="application/ld+json"]')
    .toArray()
    .flatMap((script) => JSON.parse(page(script).text()) as SchemaItem[])
    .filter((item): item is SchemaEvent => item["@type"] === "Event");
  return readSiteEvents(
    events.map(({ name, url, startDate }) => {
      const [day, time] = startDate.split("T");
      return {
        id: new URL(url).pathname,
        title: load(name).text(),
        day,
        doors: time?.slice(0, 5) ?? null,
        genres: [],
        price: "",
        status: "scheduled",
        pageUrl: url,
        ticketUrl: url,
        support: [],
        notAGig: null,
      };
    }),
    "The Social",
  );
}
