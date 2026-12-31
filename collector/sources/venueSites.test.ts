import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Listings } from "../gig.ts";
import * as calendar from "./eventsCalendar.ts";
import * as hope from "./hopeAndAnchor.ts";
import { type MothShow, readShows } from "./mothClub.ts";
import { readEventsPage } from "./theSocial.ts";

const billsIn = ({ gigs }: Listings) =>
  gigs.map(({ artists }) => artists.map(({ name }) => name));
const reasonsIn = ({ leftOut }: Listings) =>
  leftOut.map(({ reason }) => reason);

beforeEach(() => vi.useFakeTimers({ now: new Date("2027-03-01T12:00Z") }));
afterEach(() => vi.useRealTimers());

describe("Hope & Anchor", () => {
  const event: hope.HopeAndAnchorEvent = {
    id: 7,
    title: "Pale Kites / Night Bus",
    date: "2027-03-05",
    doors_time: "19:30",
    status: "upcoming",
    price: "£10.00 + £1.00 fee",
    ticket_url: null,
    web_url: "https://example.com/#event/7",
    genres: ["Mixed", "Punk"],
    bands: [],
  };

  it("reads its events", () => {
    const listings = hope.readEvents([event]);
    expect(billsIn(listings)).toEqual([["Pale Kites", "Night Bus"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "7",
      startsAt: "2027-03-05T19:30:00.000Z",
      genre: "Punk",
      priceFrom: 1100,
      ticketUrl: "https://example.com/#event/7",
    });
  });

  it("keeps a cancelled one, marked as cancelled", () => {
    const { gigs } = hope.readEvents([{ ...event, status: "cancelled" }]);
    expect(gigs[0].status).toBe("cancelled");
  });
});

describe("The Events Calendar", () => {
  const event = (
    title: string,
    categories: string[] = [],
    changes: Partial<calendar.CalendarEvent> = {},
  ): calendar.CalendarEvent => ({
    id: 7,
    title,
    url: "https://example.com/event/7",
    website: "",
    start_date: "2027-07-10 19:30:00",
    all_day: false,
    cost: "",
    categories: categories.map((name) => ({ name })),
    ...changes,
  });
  const read = (...events: calendar.CalendarEvent[]) =>
    calendar.readEvents(events, "The Hall");

  it("reads its events, with times in London and text as HTML", () => {
    const listings = read(
      event("Night Owl&#8217;s Den presents: Pale Kites &#038; Co", ["Folk"], {
        cost: "&#163;8.00 &#8211; &#163;12.50",
        website: "https://example.com/tickets",
      }),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites & Co"]]);
    expect(listings.gigs[0]).toMatchObject({
      startsAt: "2027-07-10T18:30:00.000Z",
      title: "Night Owl’s Den presents: Pale Kites & Co",
      genre: "Folk",
      priceFrom: 800,
      priceTo: 1250,
      ticketUrl: "https://example.com/tickets",
    });
  });

  it("has no time for an all-day event", () => {
    const { gigs } = read(event("Pale Kites", [], { all_day: true }));
    expect(gigs[0].startsAt).toBeNull();
  });

  it("goes by the categories, unless a band is playing too", () => {
    const listings = read(
      event("Tin Lark", ["DJ", "House"]),
      event("Laughs", ["Comedy"]),
      event("Dress Up", ["Party"]),
      event("Pale Kites", ["Band", "DJ"]),
      event("Loud Fridays w/ Night Bus Live", ["DJ", "Party"]),
    );
    expect(reasonsIn(listings)).toEqual(["DJ set", "not music", "club night"]);
    expect(billsIn(listings)).toEqual([
      ["Loud Fridays", "Night Bus"],
      ["Pale Kites"],
    ]);
  });
});

describe("MOTH Club", () => {
  const at = "at MOTH Club, Hackney, London, Fri 5 Mar 2027.";
  const show = (
    excerpt: string,
    title = "Pale Kites Night Bus Fri 5 Mar 2027",
  ): MothShow => ({
    id: 7,
    url: "Pale-Kites",
    title_no_html: title,
    excerpt,
  });

  it("reads a show and its support", () => {
    const listings = readShows([
      show(
        `Pale Kites + Night Bus ${at} Indie, folk. Doors 7:30pm. With Tin.lark, Moth Lane. Old Trades...`,
      ),
    ]);
    expect(billsIn(listings)).toEqual([
      ["Pale Kites", "Night Bus", "Tin.lark", "Moth Lane"],
    ]);
    expect(listings.gigs[0]).toMatchObject({
      night: "2027-03-05",
      startsAt: "2027-03-05T19:30:00.000Z",
      genre: "Indie, folk",
      ticketUrl: "https://mothclub.co.uk/Pale-Kites",
    });
  });

  it("ignores support that's cut short", () => {
    const excerpt = `Pale Kites ${at} Doors 7pm. With Tin Lark, Moth...`;
    const listings = readShows([show(excerpt)]);
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(listings.gigs[0].genre).toBeNull();
  });

  it("falls back to the page's title", () => {
    const listings = readShows([show("", "Pale Kites Fri 5 Mar 2027 830pm")]);
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(listings.gigs[0]).toMatchObject({
      night: "2027-03-05",
      startsAt: null,
    });
  });

  it("leaves out comedy and club nights", () => {
    const listings = readShows([
      show(`Laughs ${at} Stand-up Comedy. Doors 7pm.`),
      show(`Loud ${at} Pop Night. Doors 9pm.`),
      show(`Louder ${at} Doors 11pm.`),
    ]);
    expect(reasonsIn(listings)).toEqual([
      "not music",
      "club night",
      "club night",
    ]);
  });
});

describe("The Social", () => {
  it("reads the events described in the page", () => {
    const events = [
      {
        "@type": "Event",
        name: "Night Owl&#8217;s Den: Pale Kites + Night Bus",
        url: "https://example.com/event/pale-kites/",
        startDate: "2027-03-05T19:00",
      },
    ];
    const listings = readEventsPage(`
      <script type="application/ld+json">{"@graph": []}</script>
      <script type="application/ld+json">${JSON.stringify(events)}</script>
    `);
    expect(billsIn(listings)).toEqual([["Pale Kites", "Night Bus"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/event/pale-kites/",
      startsAt: "2027-03-05T19:00:00.000Z",
      ticketUrl: "https://example.com/event/pale-kites/",
    });
  });

  it("fails if they've gone from the page", () => {
    expect(() => readEventsPage("<p>What's on</p>")).toThrow(
      "may have changed",
    );
  });
});
