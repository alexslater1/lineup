import { tonight } from "../../src/lib/dates.ts";
import { fetchPage } from "../fetchPage.ts";
import type { GigStatus, Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";

// Open to anyone, and described at https://hopeandanchor.info/developers/
const EVENTS_URL = "https://hopeandanchor.info/api/v1/events";

export interface HopeAndAnchorEvent {
  id: number;
  title: string;
  date: string; // "2027-03-05"
  doors_time: string | null; // "19:30"
  status: string;
  price: string | null;
  ticket_url: string | null;
  web_url: string;
  genres: string[];
  bands: { name: string }[]; // empty so far
}

interface EventsPage {
  data: HopeAndAnchorEvent[];
  pagination: { next: string | null };
}

export async function readHopeAndAnchor(): Promise<Listings> {
  const events: HopeAndAnchorEvent[] = [];
  // Without "all" it leaves out cancelled ones
  let next: string | null =
    `${EVENTS_URL}?status=all&limit=100&from=${tonight()}`;
  while (next) {
    const page = JSON.parse(await fetchPage(next)) as EventsPage;
    events.push(...page.data);
    next = page.pagination.next;
  }
  return readEvents(events);
}

export function readEvents(events: HopeAndAnchorEvent[]): Listings {
  return readSiteEvents(
    events.map((event) => ({
      id: String(event.id),
      title: event.title,
      day: event.date,
      doors: event.doors_time,
      genres: event.genres,
      price: event.price ?? "",
      status: statusOf(event),
      pageUrl: event.web_url,
      ticketUrl: event.ticket_url,
      support: event.bands.map(({ name }) => name),
      notAGig: null,
    })),
    "Hope & Anchor",
  );
}

function statusOf({ status }: HopeAndAnchorEvent): GigStatus {
  return status === "cancelled" || status === "postponed"
    ? status
    : "scheduled";
}
