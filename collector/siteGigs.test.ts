import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pricesIn, readSiteEvents, type SiteEvent } from "./siteGigs.ts";

function event(title: string, changes: Partial<SiteEvent> = {}): SiteEvent {
  return {
    id: "1",
    title,
    day: "2027-03-05",
    doors: "19:30",
    genres: [],
    price: "",
    status: "scheduled",
    pageUrl: "https://example.com/gigs/1",
    ticketUrl: null,
    support: [],
    notAGig: null,
    ...changes,
  };
}

const read = (...events: SiteEvent[]) => readSiteEvents(events, "The Hall");
const gigFrom = (title: string, changes?: Partial<SiteEvent>) =>
  read(event(title, changes)).gigs[0];

beforeEach(() => vi.useFakeTimers({ now: new Date("2027-03-01T12:00Z") }));
afterEach(() => vi.useRealTimers());

describe("readSiteEvents", () => {
  it("reads a gig", () => {
    const gig = gigFrom("Pale Kites + Night Bus at The Hall", {
      genres: ["Band", "Folk", "Jazz"],
      price: "£10",
      support: ["night bus", "Tin Lark"],
    });
    expect(gig).toMatchObject({
      sourceId: "1",
      night: "2027-03-05",
      startsAt: "2027-03-05T19:30:00.000Z",
      isDoorsTime: true,
      title: "Pale Kites + Night Bus",
      genre: "Folk, Jazz",
      priceFrom: 1000,
      status: "scheduled",
      ticketUrl: "https://example.com/gigs/1",
    });
    expect(gig.artists.map(({ name }) => name)).toEqual([
      "Pale Kites",
      "Night Bus",
      "Tin Lark",
    ]);
  });

  it("takes times as London's, and early mornings as the night before", () => {
    const summer = gigFrom("Pale Kites", { day: "2027-07-10", doors: "00:30" });
    expect(summer.startsAt).toBe("2027-07-09T23:30:00.000Z");
    expect(summer.night).toBe("2027-07-09");
  });

  it("keeps a gig with no time", () => {
    expect(gigFrom("Pale Kites", { doors: null }).startsAt).toBeNull();
  });

  it("notices changes in the title", () => {
    expect(gigFrom("CANCELLED: Pale Kites").status).toBe("cancelled");
    expect(gigFrom("** NEW DATE** Pale Kites").status).toBe("rescheduled");
  });

  it("doesn't take a notice of a change for an act", () => {
    for (const title of ["CANCELLED: Pale Kites", "Pale Kites POSTPONED"]) {
      const gig = gigFrom(title);
      expect(gig.title).toBe("Pale Kites");
      expect(gig.artists.map(({ name }) => name)).toEqual(["Pale Kites"]);
    }
  });

  it("tells apart the nights of a run that share one page", () => {
    const { gigs } = read(
      event("Pale Kites"),
      event("Pale Kites", { day: "2027-03-06" }),
      event("Moth", { id: "2" }),
    );
    expect(gigs.map(({ sourceId }) => sourceId).sort()).toEqual([
      "1 2027-03-05",
      "1 2027-03-06",
      "2",
    ]);
  });

  it("only links to web pages, without tracking", () => {
    const linkFor = (ticketUrl: string) =>
      gigFrom("Pale Kites", { ticketUrl }).ticketUrl;
    expect(
      linkFor("https://example.com/t?id=4&utm_source=x&fbclid=y&sharer_id=z"),
    ).toBe("https://example.com/t?id=4");
    expect(linkFor("javascript:alert(1)")).toBe("https://example.com/gigs/1");
    expect(linkFor("on the door")).toBe("https://example.com/gigs/1");
  });

  it("leaves out what the site or the title says isn't a gig", () => {
    const { gigs, leftOut } = read(
      event("Laughs", { notAGig: "not music" }),
      event("A Tribute to Pale Kites"),
      event("Pale Kites", { day: null }),
      event("Night Owls", { day: "2027-02-05" }), // over
    );
    expect(gigs).toEqual([]);
    expect(leftOut.map(({ reason }) => reason)).toEqual([
      "not music",
      "tribute act",
      "no date yet",
    ]);
  });

  it("shows a gig listed by two promoters once", () => {
    const { gigs } = read(
      event("Night Owls presents: Night Bus", { id: "1" }),
      event("Pale Kites, Night Bus", { id: "2" }),
    );
    expect(gigs.map(({ sourceId }) => sourceId)).toEqual(["2"]);
  });

  it("fails when nothing is coming up, unless that's usual", () => {
    const old = event("Pale Kites", { day: "2019-03-05" });
    expect(() => read()).toThrow("may have changed");
    expect(() => read(old)).toThrow("may have changed");
    expect(() => read(event("Pale Kites", { day: null }))).toThrow();
    expect(readSiteEvents([], "The Hall", { canBeEmpty: true }).gigs).toEqual(
      [],
    );
  });
});

describe("pricesIn", () => {
  it.each([
    ["£11.00 + £1.10 fee", 1210, 1210],
    ["£11.55 – £13.70", 1155, 1370],
    ["£17 ADV / £20 OTD", 1700, 2000],
    ["£10.3", 1030, 1030],
    ["Free – £8.00", 0, 800],
    ["", null, null],
    ["Doors 7.15", null, null],
  ])("reads %s", (text, priceFrom, priceTo) => {
    expect(pricesIn(text)).toEqual({ priceFrom, priceTo });
  });
});
