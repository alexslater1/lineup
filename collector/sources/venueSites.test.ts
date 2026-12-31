import { load } from "cheerio";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";
import { eventsFrom, withDetails } from "./acesAndEights.ts";
import * as calendar from "./eventsCalendar.ts";
import * as hope from "./hopeAndAnchor.ts";
import { readWhatsOn } from "./ivyHouse.ts";
import { type MothShow, readShows } from "./mothClub.ts";
import * as squarespace from "./squarespace.ts";
import { readListPage } from "./theList.ts";
import { readEventsPage } from "./theSocial.ts";
import * as pages from "./venuePages.ts";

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
    '<time class="event-time-localized-start">7:30 PM</time><time class="event-time-localized-end">11:00 PM</time>',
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

describe("venue pages", () => {
  const read = (layout: pages.PageLayout, html: string) =>
    readSiteEvents(pages.eventsOn(load(html), layout), "The Hall");

  it("goes by The Lexington's labels", () => {
    const card = (label: string, title: string) => `
      <article class="event-card">
        <a href="./event.php?id=7">${label}</a>
        <p class="event-date">Fri 5th March · 7:30pm</p>
        <h2 class="event-title"><a href="./event.php?id=7">${title}</a></h2>
        <a href="https://example.com/tickets" class="pill-filled">Tickets</a>
      </article>`;
    const listings = read(
      pages.LEXINGTON,
      card('<span class="event-label">Gig</span>', "Pale Kites, Moth ") +
        card('<span class="event-label club">Club</span>', "Loud Club") +
        card("", "Open"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/event.php?id=7",
      startsAt: "2027-03-05T19:30:00.000Z",
      ticketUrl: "https://example.com/tickets",
    });
    expect(reasonsIn(listings)).toEqual([
      "club night",
      "not labelled as a gig",
    ]);
  });

  it("skips The Waiting Room's empty blocks", () => {
    const listings = read(
      pages.WAITING_ROOM,
      `<div class="grid-item">
        <div class="date_time">Friday, March 05, 19:30</div>
        <div class="event_title">Pale Kites</div>
        <a href="https://example.com/tickets" class="ticket_link">Tickets</a>
        <div class="latenight_gig">GIG</div>
      </div>
      <div class="grid-item"><div class="event_title"></div></div>`,
    );
    expect(listings.leftOut).toEqual([]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "2027-03-05 Pale Kites",
      startsAt: "2027-03-05T19:30:00.000Z",
    });
  });

  it("reads The Dublin Castle's bands without the DJs", () => {
    const listings = read(
      pages.DUBLIN_CASTLE,
      `<div class="listing_block1">
        <div class="listing_date">Fri, 05 Mar 2027</div>
        <div class="listing_title"><a href="https://example.com/">
          Pale Kites <br> Moth <br> DJ Tin Lark <br> Night Bus <br> DJ
        </a></div>
        <div class="listing_price">Doors 7.15<br>£12 on the door</div>
      </div>`,
    );
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth", "Night Bus"]]);
    expect(listings.gigs[0]).toMatchObject({
      startsAt: "2027-03-05T19:15:00.000Z",
      priceFrom: 1200,
    });
  });

  it("leaves out late nights at Village Underground", () => {
    const item = (title: string, times: string) => `
      <li class="list--events__item">
        <time itemprop="startDate" datetime="2027-03-05T19:00:00+00:00">Fri 5 Mar</time>
        <time class="time">• ${times}</time>
        <h3 class="list--events__item__title">${title}</h3>
        <div class="listed-in">indie, folk</div>
        <div class="list--events__item__link"><a href="/events/kites/">More</a></div>
      </li>`;
    const listings = read(
      pages.VILLAGE_UNDERGROUND,
      item("Pale Kites", "19.00 — 23.00") + item("Moth", "23.00 — 05.00"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(listings.gigs[0]).toMatchObject({
      startsAt: "2027-03-05T19:00:00.000Z",
      genre: "indie, folk",
      ticketUrl: "https://villageunderground.co.uk/events/kites/",
    });
    expect(reasonsIn(listings)).toEqual(["club night"]);
  });

  it("reads Paper Dress Vintage, where the whole event is a link", () => {
    const listings = read(
      pages.PAPER_DRESS_VINTAGE,
      `<a href="https://paperdressvintage.co.uk/?p=7" class="events__event">
        <p>Fri 5 Mar</p>
        <h4>Deeper Cuts: Pale Kites</h4>
        <p>Tickets available here</p>
      </a>`,
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/?p=7",
      night: "2027-03-05",
      startsAt: null,
    });
  });

  it("leaves out comedy at The Fighting Cocks and The Spice of Life", () => {
    const cocks = read(
      pages.FIGHTING_COCKS,
      `<ul class="eventinfo">
        <h4>Loud Comedy – Pale Kites</h4>
        <li class="eDate">05/03/2027</li>
        <li class="eTime">7PM START / 6:30PM SET UP</li>
      </ul>`,
    );
    const spice = read(
      pages.SPICE_OF_LIFE,
      `<div class="event-panel">
        <h3 class="event-panel__title">Friday Night Comedy, 7PM</h3>
        <p class="event-panel__subtitle">Friday 5th March</p>
      </div>
      <div class="event-panel">
        <h3 class="event-panel__title">Monday Lunchtime Jazz: Moth (Tickets on the door only)</h3>
        <p class="event-panel__subtitle">Monday 8th March</p>
      </div>`,
    );
    expect(reasonsIn(cocks)).toEqual(["not music"]);
    expect(reasonsIn(spice)).toEqual(["not music"]);
    expect(billsIn(spice)).toEqual([["Moth"]]);
  });

  it("reads Cafe OTO's players, but not its members' prices", () => {
    const html = `
      <div class="each-activity">
        <div class="each-header"><p>Friday 5 March 2027, 8.30–11pm</p></div>
        <div class="each-header"><p>
          <span class="prefix">Night Owls:</span>
          <a href="/events/pale-kites/">Pale Kites + Moth</a>
          <span class="suffix">w/ Tin Lark</span>
        </p></div>
        <div class="each-price">
          <style>.each-price { padding: 5px }</style>
          <span>£14</span> <span><a href="#">£12 Advance</a></span>
          <span><a href="/membership/">FREE FOR MEMBERS</a></span>
        </div>
      </div>
      <div id="iscroll_other"><a href="?page=2"></a></div>`;
    const listings = read(pages.CAFE_OTO, html);
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth", "Tin Lark"]]);
    expect(listings.gigs[0]).toMatchObject({
      startsAt: "2027-03-05T20:30:00.000Z",
      priceFrom: 1200,
      priceTo: 1400,
    });
    expect(pages.CAFE_OTO.nextPage?.(load(html))).toBe("?page=2");
  });

  it("goes by KOKO's own name for its club nights", () => {
    const tile = (venue: string, title: string) => `
      <div class="EventTile-module-scss-module__3x__component">
        <a href="/events/kites">
          <div class="EventTile-module-scss-module__3x__venue">${venue}</div>
          <div class="EventTile-module-scss-module__3x__title">${title}</div>
          <div class="EventTile-module-scss-module__3x__date">Fri 05 Mar</div>
        </a>
      </div>`;
    const listings = read(
      pages.KOKO,
      tile("KOKO", "Pale Kites &amp; Friends") +
        tile("Electronic Nights", "Moth"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/events/kites",
      night: "2027-03-05",
      startsAt: null,
      ticketUrl: "https://www.koko.co.uk/events/kites",
    });
    expect(reasonsIn(listings)).toEqual(["club night"]);
  });

  it("reads Scala's support acts, and its club nights by colour", () => {
    const item = (colour: string, title: string, subtitle: string) => `
      <li class="tb-event-item-a">
        <div class="tb-event-textbox-a" style="background: ${colour}">
          <p class="date-a">Friday 5th March 2027</p>
          <h2><a href="https://scala.co.uk/events/kites/">${title}</a></h2>
          <h3 class="tb-event-subtitle-a">${subtitle}</h3>
          <div class="left-morebox"><a href="https://example.com/">Buy</a></div>
        </div>
        <p class="time-a">7:00 pm until 6:00 am | From £19.04</p>
      </li>`;
    const listings = read(
      pages.SCALA,
      item("#D3506E", "Pale Kites [LIVE]", "Plus Moth and Tin Lark") +
        item("#6B94DE", "Loud Night", ""),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth", "Tin Lark"]]);
    expect(listings.gigs[0]).toMatchObject({
      startsAt: "2027-03-05T19:00:00.000Z",
      priceFrom: 1904,
      ticketUrl: "https://example.com/",
    });
    expect(reasonsIn(listings)).toEqual(["club night"]);
  });

  it("leaves out Union Chapel's tours and comedy", () => {
    const card = (title: string) => `
      <div class="group">
        <h2>${title}</h2><p>Fri, 5 Mar 2027</p>
        <a href="https://example.com/" class="btn btn-primary">Book Now</a>
        <a href="/venue/whats-on/kites" class="btn btn-outline-dark">More</a>
      </div>`;
    const listings = read(
      pages.UNION_CHAPEL,
      card("Pale Kites Together, Acoustic (Extra Show Added)") +
        card("Guided Tour | March 2027") +
        card("Live At The Chapel with Zoe Lark"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"]]);
    expect(reasonsIn(listings)).toEqual(["not music", "not music"]);
  });

  it("reads New Cross Inn's titles and times", () => {
    const { gigs } = read(
      pages.NEW_CROSS_INN,
      `<ul><li>
        <a href="https://example.com/events/kites">
          <h3 class="nci-event-name">Pale Kites</h3>
        </a>
        <dl><dd>05 Mar 2027 @ 18:00</dd></dl>
      </li></ul>`,
    );
    expect(gigs[0]).toMatchObject({
      sourceId: "/events/kites",
      startsAt: "2027-03-05T18:00:00.000Z",
    });
  });

  it("reads Barfly's gigs, but not its club nights or the pub's events", () => {
    const card = (list: string, label: string, title: string) => `
      <div class="${list}"><div class="barfly--event--card--wrapper">
        <a href="/whats-on/kites" class="barfly--event--card--image--wrapper"></a>
        <div class="barfly--event--card--title">${title}</div>
        <div class="barfly--event--card--date">March 5, 2027</div>
        <div class="event--category--identifier">${label}</div>
      </div></div>`;
    const listings = read(
      pages.BARFLY,
      card("collection-list", "LIVE", "Pale Kites & more") +
        card("collection-list", "", "Moth + More") +
        card("collection-list", "CLUB", "Loud Night") +
        card("collection-list-4", "", "Sunday Lunch"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"], ["Moth"]]);
    expect(reasonsIn(listings)).toEqual(["club night"]);
  });

  it("reads The 100 Club's bands, not its festivals", () => {
    const html = `
      <div class="event-post"><a href="https://example.com/f/7" class="wrap">
        <h2>Resolution 2027: Pale Kites + Moth + DJ Tin Lark</h2>
        <p class="date"><span>Fri</span> 5 March 2027</p>
        <p class="time">7.30pm - 11pm</p>
        <p class="price">£16 adv + bf</p>
      </a></div>
      <p class="next-posts"><a href="https://example.com/page/2/">More</a></p>`;
    const listings = read(pages.HUNDRED_CLUB, html);
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "2027-03-05 Pale Kites + Moth",
      startsAt: "2027-03-05T19:30:00.000Z",
      priceFrom: 1600,
      ticketUrl: "https://example.com/f/7",
    });
    expect(pages.HUNDRED_CLUB.nextPage?.(load(html))).toBe(
      "https://example.com/page/2/",
    );
  });

  it("reads The Grace, and leaves out Oslo's club nights", () => {
    const card = (title: string) => `
      <div class="guide__grid-col">
        <h6 class="card__strip-heading">Live</h6>
        <h6 class="card__strip-heading">Fri.05.Mar.27</h6>
        <a href="https://www.thegrace.london/gigs/kites/" class="card__heading">
          ${title}
        </a>
        <p class="card__description">Support: Moth +Tin Lark</p>
        <a href="https://example.com/" class="js-gig-guide-tickets">Tickets</a>
      </div>`;
    const grace = read(pages.GRACE, card("Pale Kites"));
    expect(billsIn(grace)).toEqual([["Pale Kites", "Moth", "Tin Lark"]]);
    expect(grace.gigs[0]).toMatchObject({
      sourceId: "/gigs/kites/",
      night: "2027-03-05",
      ticketUrl: "https://example.com/",
    });
    const oslo = read(pages.OSLO, card("Loud Night [Club]"));
    expect(reasonsIn(oslo)).toEqual(["club night"]);
  });

  it("uses the listings page when a ticket link is mistyped", () => {
    const { gigs } = read(
      pages.SPICE_OF_LIFE,
      `<div class="event-panel">
        <h3 class="event-panel__title">Pale Kites</h3>
        <p class="event-panel__subtitle">Friday 5th March</p>
        <a href="https://" class="button-primary--event">Book Tickets</a>
      </div>`,
    );
    expect(gigs[0].ticketUrl).toBe("https://www.spiceoflifesoho.com/events/");
  });

  it("reads The Windmill, where each event is a link", () => {
    const listings = read(
      pages.WINDMILL,
      `<a class="Link EventLink" href="/events/2027-03-05-pale-kites">
        <div class="when"><span>Fri, Mar 5</span> <span>8:00 PM</span></div>
        <span class="title name">Pale Kites, Moth and more</span>
        <div class="price">£10adv/£15 door</div>
      </a>`,
    );
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth"]]);
    expect(listings.gigs[0]).toMatchObject({
      sourceId: "/events/2027-03-05-pale-kites",
      startsAt: "2027-03-05T20:00:00.000Z",
      priceFrom: 1000,
      priceTo: 1500,
      ticketUrl:
        "https://www.windmillbrixton.co.uk/events/2027-03-05-pale-kites",
    });
  });

  it("reads only The Victoria's events, with the acts the page names", () => {
    const card = (venue: string, title: string, ...acts: string[]) => `
      <div class="jsc-card" data-venue="${venue}">
        <p class="jsc-date">Fri 5 Mar, 7:30pm</p>
        <h3 class="jsc-title">${title}</h3>
        <ul>${acts.map((act) => `<li><span class="jsc-act-name">${act}</span></li>`).join("")}</ul>
      </div>`;
    const listings = read(
      pages.VICTORIA,
      card("hand-of-glory", "Tin Lark") +
        card("the-victoria", "Pale Kites & Moth", "Pale Kites", "Moth", "Owl"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites", "Moth", "Owl"]]);
  });

  it("keeps apart the dates of one night at The Harrison", () => {
    const night = (date: string) => `
      <article class="mec-event-article">
        <h4 class="mec-event-title"><a href="https://example.com/kites/">Pale Kites</a></h4>
        <div class="mec-event-date">${date}</div>
        <span class="mec-start-time">7:30 pm</span>
      </article>`;
    const { gigs } = read(
      pages.HARRISON,
      night("Friday 05 Mar 2027") + night("Friday 12 Mar 2027"),
    );
    expect(gigs.map(({ sourceId }) => sourceId)).toEqual([
      "2027-03-05 Pale Kites",
      "2027-03-12 Pale Kites",
    ]);
    expect(gigs[0].ticketUrl).toBe("https://example.com/kites/");
  });

  it("reads The Water Rats, which gives no year or weekday", () => {
    const { gigs } = read(
      pages.WATER_RATS,
      `<div>
        <div class="event_date"><span>Mar</span> <span> 05 </span></div>
        <div class="event_desc">
          <a href="https://example.com/pale-kites/"><div class="event_title">Pale Kites</div></a>
          <div class="event_time">Doors: 19:30</div>
        </div>
      </div>`,
    );
    expect(gigs[0]).toMatchObject({
      sourceId: "/pale-kites/",
      startsAt: "2027-03-05T19:30:00.000Z",
    });
  });

  it("leaves out Mascara Bar's karaoke and all-nighters", () => {
    const listings = read(
      pages.MASCARA_BAR,
      ["Karaoke Night", "Soul All Nighter"]
        .map(
          (title) => `<div class="views-field">
            <h3>Friday Mar 05 - 21:00</h3>
            <h4 class="card-title"><a href="/events/7">${title}</a></h4>
          </div>`,
        )
        .join(""),
    );
    expect(listings.gigs).toEqual([]);
    expect(reasonsIn(listings)).toEqual([
      "quiz, jam or open mic",
      "club night",
    ]);
  });

  it("stops at Dingwalls' last page", () => {
    const next = (page: number) =>
      pages.DINGWALLS.nextPage?.(
        load(
          `<div class="e-load-more-anchor" data-page="${page}" data-max-page="2" data-next-page="/whats-on/${page + 1}/"></div>`,
        ),
      );
    expect([next(1), next(2)]).toEqual(["/whats-on/2/", undefined]);
  });

  it("fails on an empty or changed page", () => {
    expect(() => read(pages.LEXINGTON, "<p>What's on</p>")).toThrow(
      "may have changed",
    );
    const undated = `<div class="type-gig"><h1><a href="/gig/moth/">Moth</a></h1></div>`;
    expect(() => read(pages.DINGWALLS, undated)).toThrow("may have changed");
  });
});

describe("Aces and Eights", () => {
  const events = (title: string) =>
    eventsFrom(
      load(`<div class="listings"><div class="text">
        <span class="event-date">Friday 5th March 2027</span><br>
        <a href="https://example.com/kites/" class="acts">${title}</a><br>07:30 PM<br>
        <span class="price">£5</span>
      </div></div>`),
    );
  const details = (text: string) =>
    `<div class="eve-desc"><p>${text}</p></div>`;

  it("reads support acts from the event's own page", () => {
    const [event] = events("Pale Kites 2027");
    const page = details("Songs. With support from Moth and Tin Lark");
    const listings = readSiteEvents([withDetails(event, page)], "The Hall");
    expect(billsIn(listings)).toEqual([
      ["Pale Kites 2027", "Moth", "Tin Lark"],
    ]);
    expect(listings.gigs[0].startsAt).toBe("2027-03-05T19:30:00.000Z");
  });

  it("leaves out comedy, by the title or the event's own page", () => {
    expect(events("Pale Kites (WIP)")[0].notAGig).toBe("not music");
    const [event] = events("Pale Kites");
    expect(event.notAGig).toBeNull();
    const page = details("A bit of stand-up about owls.");
    expect(withDetails(event, page).notAGig).toBe("not music");
  });
});

describe("The List", () => {
  const event = (title: string, category = "Music", about = "Songs.") =>
    `<article>
      <a href="/whats-on/7-kites"></a>
      <div><h2><a href="/whats-on/7-kites">${title}</a></h2>
      <p><time datetime="2027-03-05">5 Mar 2027</time></p></div>
      <div><a href="/whats-on/category/x">${category}</a></div>
      <p>${about}</p>
    </article>`;
  const read = (events: string, slug = "1-hall") =>
    readListPage(
      `<h1>The Hall</h1><div id="venue-events">${events}</div>`,
      slug,
      "The Hall",
    );

  it("reads the date and artists, with a link to the event", () => {
    const listings = read(event("Loud Week 2027: Pale Kites + Night Bus"));
    expect(billsIn(listings)).toEqual([["Pale Kites", "Night Bus"]]);
    expect(listings.gigs[0]).toMatchObject({
      night: "2027-03-05",
      startsAt: null,
      genre: null,
      ticketUrl: "https://list.co.uk/whats-on/7-kites",
    });
  });

  it("tells apart a tour's gigs at two venues", () => {
    const ids = ["1-hall", "2-shop"].map(
      (slug) => read(event("Pale Kites"), slug).gigs[0].sourceId,
    );
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("keeps a record shop's gigs, but not its talks and signings", () => {
    const listings = read(
      event("Pale Kites: Stripped Back/Q&amp;a + Signing") +
        event("Tin Lark: Solo Acoustic Performance + Signing") +
        event("Night Bus: 'Moth' Album Signing") +
        event("Moth: in Conversation + Book Signing"),
    );
    expect(billsIn(listings)).toEqual([["Pale Kites"], ["Tin Lark"]]);
    expect(reasonsIn(listings)).toEqual(["talk or signing", "talk or signing"]);
  });

  it("goes by the category and description too", () => {
    const listings = read(
      event("Pale Kites", "Theatre") +
        event("Clouds", "Music", "Mixed by our resident R&amp;B selectors") +
        event("80 Years of Moth", "Music", "A listening party in the shop") +
        event("Night Bus", "Dance"),
    );
    expect(billsIn(listings)).toEqual([["Night Bus"]]);
    expect(reasonsIn(listings)).toEqual([
      "not music",
      "club night",
      "listening party",
    ]);
  });

  it("fails when the page has no events", () => {
    expect(() => read("")).toThrow("No events were found");
  });
});
