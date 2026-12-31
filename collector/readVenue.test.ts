import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Gig, LeftOut } from "./gig.ts";
import { readVenue } from "./readVenue.ts";
import type { TicketmasterVenue } from "./venues.ts";

const NIGHT = "2027-03-05";

function siteGig(title: string, changes: Partial<Gig> = {}): Gig {
  return {
    sourceId: `/${title}`,
    night: NIGHT,
    startsAt: null,
    isDoorsTime: true,
    title,
    genre: null,
    priceFrom: null,
    priceTo: null,
    status: "scheduled",
    ticketUrl: "https://example.com/tickets",
    artists: [
      { name: title, spotifyId: null, youtubeUrl: null, instagramUrl: null },
    ],
    spotifyTrackId: null,
    ...changes,
  };
}

function hall(gigs: Gig[], leftOut: LeftOut[] = []): TicketmasterVenue {
  return {
    id: "hall",
    name: "The Hall",
    listingsUrl: "https://example.com/hall",
    ticketmasterIds: ["venue-1"],
    readSite: () => Promise.resolve({ gigs, leftOut }),
  };
}

/** Has Ticketmaster list these, all on the same night at 19:30. */
function onTicketmaster(...names: string[]) {
  const events = names.map((name, i) => ({
    id: `tm-${i}`,
    name,
    url: "https://example.com/ticketmaster",
    dates: {
      start: {
        localDate: NIGHT,
        localTime: "19:30:00",
        dateTime: `${NIGHT}T19:30:00Z`,
      },
    },
  }));
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      Response.json({ _embedded: { events }, page: { totalPages: 1 } }),
    ),
  );
}

const read = async (venue: TicketmasterVenue) =>
  (await readVenue(venue, "key")).gigs.map(({ source, title }) => [
    source,
    title,
  ]);

beforeEach(() => onTicketmaster("Pale Kites"));
afterEach(() => vi.unstubAllGlobals());

describe("readVenue", () => {
  it("adds the gigs that are only on the venue's own site", async () => {
    const site = hall([
      siteGig("PALE KITES"),
      siteGig("Night Bus"),
      siteGig("Pale Kites", { night: "2027-03-04" }),
    ]);
    expect(await read(site)).toEqual([
      ["hall", "Pale Kites"],
      ["ticketmaster", "Pale Kites"],
      ["hall", "Night Bus"],
    ]);
  });

  it("keeps an early and a late show apart", async () => {
    const early = siteGig("Pale Kites", { startsAt: `${NIGHT}T14:00:00Z` });
    expect(await read(hall([early]))).toHaveLength(2);
  });

  it("leaves out a gig that Ticketmaster says is a tribute", async () => {
    onTicketmaster("Moth UK (Moth Tribute)", "Pale Kites");
    const site = hall([siteGig("Moth UK"), siteGig("Tin Lark")]);
    expect(await read(site)).toEqual([
      ["ticketmaster", "Pale Kites"],
      ["hall", "Tin Lark"],
    ]);
  });

  it("lists what either source left out", async () => {
    onTicketmaster("Quiz Night");
    const party = { night: NIGHT, title: "Loud Club", reason: "club night" };
    const { leftOut } = await readVenue(hall([], [party]), "key");
    expect(leftOut.map(({ title }) => title)).toEqual([
      "Quiz Night",
      "Loud Club",
    ]);
  });

  it("fails if either source does", async () => {
    const broken = {
      ...hall([]),
      readSite: () => Promise.reject(new Error("The site is down")),
    };
    await expect(readVenue(broken, "key")).rejects.toThrow("The site is down");
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response(null, { status: 500 })),
    );
    await expect(readVenue(hall([siteGig("Moth")]), "key")).rejects.toThrow(
      "Ticketmaster answered 500",
    );
  });
});
