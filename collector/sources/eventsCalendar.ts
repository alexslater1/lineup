import { load } from "cheerio";
import { tonight } from "../../src/lib/dates.ts";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";

export interface CalendarEvent {
  id: number;
  title: string; // HTML, as are the prices and categories
  url: string;
  website: string; // where tickets are sold, or empty
  start_date: string; // "2027-03-05 19:30:00"
  all_day: boolean;
  cost: string;
  categories: { name: string }[];
}

interface EventsPage {
  events: CalendarEvent[];
  next_rest_url?: string;
}

interface CalendarOptions {
  canBeEmpty?: boolean;
}

/** Reads a WordPress site that uses The Events Calendar, from its own feed. */
export async function readCalendar(
  site: string,
  venueName: string,
  options?: CalendarOptions,
): Promise<Listings> {
  const events: CalendarEvent[] = [];
  let next: string | undefined =
    `${site}/wp-json/tribe/events/v1/events?per_page=50&start_date=${tonight()}`;
  while (next) {
    const page = JSON.parse(await fetchPage(next)) as EventsPage;
    events.push(...page.events);
    next = page.next_rest_url;
  }
  return readEvents(events, venueName, options);
}

export function readEvents(
  events: CalendarEvent[],
  venueName: string,
  options?: CalendarOptions,
): Listings {
  return readSiteEvents(
    events.map((event) => {
      // Always London time, though some sites label it as UTC
      const [day, time] = event.start_date.split(" ");
      const title = textOf(event.title);
      const categories = event.categories.map(({ name }) => textOf(name));
      return {
        id: String(event.id),
        title,
        day,
        doors: event.all_day ? null : time.slice(0, 5),
        genres: categories,
        price: textOf(event.cost),
        status: "scheduled",
        pageUrl: event.url,
        ticketUrl: event.website,
        support: [],
        notAGig: whyLeftOut(title, categories),
      };
    }),
    venueName,
    options,
  );
}

function whyLeftOut(title: string, categories: string[]): string | null {
  const labels = categories.map((name) => name.toLowerCase());
  if (labels.some((label) => ["comedy", "magic", "market"].includes(label))) {
    return "not music";
  }
  if (labels.includes("band") || /\blive\b/i.test(title)) return null;
  if (labels.includes("dj")) return "DJ set";
  return labels.includes("party") ? "club night" : null;
}

function textOf(html: string): string {
  return load(html).text().trim();
}
