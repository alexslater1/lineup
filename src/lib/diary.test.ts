import { describe, expect, it } from "vitest";
import { billing, diaryEntry, groupByYear, type DiaryGig } from "./diary.ts";
import type { Gig, Venue } from "./gigs.ts";

function gig(change: Partial<DiaryGig>): DiaryGig {
  return {
    id: 1,
    night: "2025-06-14",
    venue: "The Old Granary",
    city: "Leeds",
    title: null,
    rating: null,
    setlistUrl: null,
    artists: [
      { id: 1, name: "Mara Quill" },
      { id: 2, name: "Nettle" },
    ],
    ...change,
  };
}

describe("diaryEntry", () => {
  it("keeps only the night, venue and artists", () => {
    const venue: Venue = {
      id: "foundry",
      name: "The Foundry",
      listingsUrl: "https://example.com/foundry",
      listed: true,
      collected: true,
      lastReadAt: null,
    };
    const listing: Gig = {
      id: 12,
      venueId: "foundry",
      source: "ticketmaster",
      sourceId: "a1",
      night: "2027-03-05",
      startsAt: "2027-03-05T19:00:00Z",
      title: "Mara Quill: The Long Way Home Tour",
      genre: "Folk",
      priceFrom: 1200,
      priceTo: 1500,
      status: "rescheduled",
      movedFrom: "2027-03-04",
      ticketUrl: "https://example.com/tickets/a1",
      listed: false,
      artists: ["Mara Quill", "The Tin Harbour"].map((name, id) => ({
        id,
        name,
        spotifyId: null,
        spotifyIsGuess: false,
        chosenPage: null,
        youtubeUrl: null,
        instagramUrl: null,
      })),
    };
    expect(diaryEntry(listing, venue)).toEqual({
      sourceId: "lineup:12",
      night: "2027-03-05",
      venue: "The Foundry",
      artists: [
        { name: "Mara Quill", matchName: "maraquill" },
        { name: "The Tin Harbour", matchName: "tinharbour" },
      ],
    });
  });
});

describe("groupByYear", () => {
  it("splits gigs at the new year and keeps their order", () => {
    const gigs = [
      gig({ id: 4, night: "2026-01-01" }),
      gig({ id: 3, night: "2025-12-31" }),
      gig({ id: 2, night: "2025-02-01" }),
      gig({ id: 1, night: "2023-07-08" }),
    ];
    expect(
      groupByYear(gigs).map(({ year, gigs }) => [
        year,
        gigs.map(({ id }) => id),
      ]),
    ).toEqual([
      ["2026", [4]],
      ["2025", [3, 2]],
      ["2023", [1]],
    ]);
  });
});

describe("billing", () => {
  it("puts the headliner first and the support after", () => {
    expect(billing(gig({}))).toEqual({
      name: "Mara Quill",
      others: ["Nettle"],
    });
  });

  it("uses a festival's name and lists everyone", () => {
    expect(billing(gig({ title: "Saltmarsh Weekender" }))).toEqual({
      name: "Saltmarsh Weekender",
      others: ["Mara Quill", "Nettle"],
    });
  });

  it("falls back to the venue when nobody is on the bill", () => {
    expect(billing(gig({ artists: [] }))).toEqual({
      name: "The Old Granary",
      others: [],
    });
  });
});
