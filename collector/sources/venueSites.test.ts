import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Listings } from "../gig.ts";
import * as calendar from "./eventsCalendar.ts";
import * as hope from "./hopeAndAnchor.ts";
import { readWhatsOn } from "./ivyHouse.ts";
import { type MothShow, readShows } from "./mothClub.ts";
import * as squarespace from "./squarespace.ts";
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

describe("Squarespace", () => {
  const event = (
    title: string,
    time: string,
    extra = "",
    state = "upcoming",
  ) => `
    <article class="eventlist-event eventlist-event--${state}">
      ${extra}
      <h1 class="eventlist-title">
        <a href="/events/pale-kites" class="eventlist-title-link">${title}</a>
      </h1>
      <time class="event-date" datetime="2027-07-10">Sat, 10 Jul 2027</time>
      ${time}
      <div class="eventlist-description">
        <p>PALE KITES plus support from TIN LARK live at The Hall</p>
        <a href="https://example.com/band">Pale Kites</a>
        <a href="https://example.com/tickets">BUY TICKETS</a>
      </div>
    </article>`;
  const evening =
    '<time class="event-time-24hr-start" datetime="2027-07-10">19:30</time>';
  const read = (...events: string[]) =>
    squarespace.readEventsPage(
      events.join(""),
      "https://example.com/events",
      "The Hall",
    );

  it("reads an event", () => {
    const listings = read(event("Pale Kites x Night Bus", evening));
    expect(billsIn(listings)).toEqual([
      ["Pale Kites", "Night Bus", "TIN LARK"],
    ]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/events/pale-kites",
      startsAt: "2027-07-10T18:30:00.000Z",
      isDoorsTime: true,
      ticketUrl: "https://example.com/tickets",
    });
  });

  it.each([
    '<span class="event-time-24hr"><time class="event-time-24hr">19:30</time></span>',
    '<time class="event-time-localized-start">19:30</time><time class="event-time-localized-end">23:00</time>',
    '<time class="event-time-localized">19:30</time><time class="event-time-localized">04:00</time>',
  ])("finds the start in each layout", (time) => {
    const { gigs } = read(event("Pale Kites", time));
    expect(gigs[0].startsAt).toBe("2027-07-10T18:30:00.000Z");
  });

  it("goes by the site's labels", () => {
    const labelled = (...labels: string[]) =>
      event(
        "Pale Kites",
        evening,
        `<div class="eventlist-cats">${labels.map((label) => `<a>${label}</a>`).join()}</div>`,
      );
    expect(
      reasonsIn(read(labelled("club"), labelled("gig", "tribute"))),
    ).toEqual(["club night", "tribute act"]);
    expect(billsIn(read(labelled("gig")))).toHaveLength(1);
  });

  it("fails if there's nothing but past events", () => {
    expect(() => read(event("Pale Kites", evening, "", "past"))).toThrow(
      "may have changed",
    );
  });
});

describe("The Ivy House", () => {
  const item = (
    title: string,
    description: string,
    buttonText = "buy tickets",
  ) => ({
    title,
    description,
    button: { buttonText, buttonLink: "https://example.com/tickets" },
  });
  const read = (...userItems: object[]) => {
    const sections = [{ typeName: "page" }, { userItems }];
    const escaped = sections.map((section) =>
      JSON.stringify(section).replaceAll('"', "&quot;"),
    );
    return readWhatsOn(
      escaped
        .map((json) => `<div data-current-context="${json}"></div>`)
        .join(""),
    );
  };

  it("reads a dated item", () => {
    const listings = read(
      item(
        "New Songs: Pale Kites + Night Bus",
        "<p>Fri 5 Mar / 19:30 / £13.50</p><p>Support from Tin Lark.</p>",
      ),
    );
    expect(billsIn(listings)).toEqual([
      ["Pale Kites", "Night Bus", "Tin Lark"],
    ]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "2027-03-05 New Songs: Pale Kites + Night Bus",
      startsAt: "2027-03-05T19:30:00.000Z",
      priceFrom: 1350,
      ticketUrl: "https://example.com/tickets",
    });
  });

  it("works out the year from the weekday", () => {
    const { gigs } = read(
      item("Pale Kites", "<p>Wed 5 Jan / 19:30 / £8</p>"),
      item("Night Bus", "<p>Sun 28 Feb / 19:30 / £8</p>"), // over
    );
    expect(gigs.map(({ night }) => night)).toEqual(["2028-01-05"]);
  });

  it("doesn't take a table booking for tickets", () => {
    const { gigs } = read(
      item(
        "Pale Kites",
        "<p>Sun 7 Mar / 16:00 / Free Entry</p>",
        "book a table",
      ),
    );
    expect(gigs[0].ticketUrl).toBe("https://www.ivyhousenunhead.com/whats-on");
  });

  it("leaves out weekly events and those that aren't music", () => {
    const listings = read(
      item("Knitting", "<p>Every Monday at 7pm</p>"),
      item("Lino Print Workshop", "<p>Fri 5 Mar / 19:00 / £20</p>"),
      item("Laughs", "<p>Tue 9 Mar / £11 / 7pm</p><p>Songs and stand-up.</p>"),
      item("Quiz", "<p>Wed 10 Mar / 20:00 / £2.50</p>"),
    );
    expect(listings.gigs).toEqual([]);
    expect(reasonsIn(listings)).toEqual([
      "not music",
      "not music",
      "quiz, jam or open mic",
    ]);
  });
});
